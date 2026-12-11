"""Read-only district production catalogue and linked existing market archive."""
import sqlite3
from api.agriculture_cloud import open_cloud
from contextlib import closing
from pathlib import Path
from fastapi import HTTPException, Query

ROOT = Path(__file__).resolve().parents[1] / 'agricultural_data'
DB = ROOT / 'agriculture.sqlite3'

def district_key(value):
    key = ''.join(c for c in value.casefold() if c.isalnum())
    return {'aurangabad':'chhatrapatisambhajinagar','sambhajinagar':'chhatrapatisambhajinagar','ahmednagar':'ahilyanagar','ahmadnagar':'ahilyanagar','osmanabad':'dharashiv','bid':'beed','buldana':'buldhana'}.get(key,key)

def connect():
    cloud = open_cloud('production')
    if cloud is not None: return cloud
    try:
        conn = sqlite3.connect(DB.resolve().as_uri()+'?mode=ro',uri=True)
        conn.row_factory = sqlite3.Row
        return conn
    except sqlite3.Error as exc:
        raise HTTPException(503,'Agricultural catalogue missing or unavailable') from exc

def market_coverage(district=None):
    from api.agriculture_cloud import market_connection as database
    try:
        with database() as conn:
            rows = conn.execute('SELECT district,COUNT(*),MIN(day),MAX(day) FROM prices GROUP BY district').fetchall()
            storage = getattr(conn, 'source', 'local')
        rows = [r for r in rows if district is None or district_key(r[0])==district_key(district)]
        return {'status':'available' if rows else 'no matching records','records':sum(r[1] for r in rows),'first_date':min((r[2] for r in rows),default=None),'last_date':max((r[3] for r in rows),default=None),'districts':len(rows),'storage':storage,'source':'Existing AGMARKNET archive; dates reflect actual stored records'}
    except sqlite3.Error:
        return {'status':'archive unavailable','records':None}

def register_agriculture(app):
    from api.regional_soil import register_soil, coverage
    register_soil(app, district_key)
    from api.regional_irrigation import register_irrigation, coverage as irrigation_coverage
    register_irrigation(app, district_key)
    @app.get('/agriculture/status')
    def status():
        with closing(connect()) as c:
            stats=dict(c.execute('SELECT COUNT(*) records,COUNT(DISTINCT district_key) districts,COUNT(DISTINCT crop_id) crops,MIN(crop_year) first_year,MAX(crop_year) last_year,SUM(CASE WHEN production IS NULL THEN 1 ELSE 0 END) missing_production FROM production_history').fetchone())
            sources=[dict(r) for r in c.execute('SELECT * FROM dataset_metadata')]
            storage=getattr(c,'source','local')
        return {'storage':storage,'production':stats,'market':market_coverage(),'soil':coverage(),'irrigation':irrigation_coverage(),'datasets':sources,'limitations':['Regional soil-zone descriptions are available; historical irrigation project statistics are available; farm measurements, demand and village-level datasets are not imported.','Historical production is not current supply or demand.','Area and production units are not explicitly documented in the supplied CSV.']}

    @app.get('/agriculture/districts')
    def districts():
        with closing(connect()) as c:
            return [dict(r) for r in c.execute('SELECT * FROM districts ORDER BY name')]

    @app.get('/agriculture/history')
    def history(district: str=Query(...,min_length=1,max_length=100), crop: str=Query('',max_length=100), season: str=Query('',max_length=40)):
        with closing(connect()) as c:
            key=district_key(district)
            if not c.execute('SELECT 1 FROM districts WHERE district_key=?',(key,)).fetchone():
                raise HTTPException(404,'No historical district coverage in uploaded dataset')
            rows=[dict(r) for r in c.execute('''SELECT h.crop_year,h.season,c.name crop,c.is_aggregate,h.area,h.production FROM production_history h JOIN crops c ON c.crop_id=h.crop_id WHERE h.district_key=? AND (?='' OR c.name=? COLLATE NOCASE) AND (?='' OR h.season=? COLLATE NOCASE) ORDER BY h.crop_year,h.season,c.name''',(key,crop,crop,season,season))]
        return {'storage':getattr(c,'source','local'),'district':district,'records':rows,'count':len(rows),'market':market_coverage(district),'note':'Raw reported values; aggregate crop categories overlap individual crops. No demand inference.'}
