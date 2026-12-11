"""Published regional soil descriptions, not farm-level measurements."""
from pathlib import Path
from contextlib import closing
import sqlite3
from api.agriculture_cloud import open_cloud
from fastapi import Query, HTTPException
DB=Path(__file__).resolve().parents[1]/'agricultural_data'/'soil_profiles.sqlite3'
def connection():
    cloud = open_cloud('soil')
    if cloud is not None: return cloud
    c=sqlite3.connect(DB.resolve().as_uri()+'?mode=ro',uri=True)
    c.row_factory=sqlite3.Row
    return c

def coverage():
    with closing(connection()) as c:
        return {**dict(c.execute('SELECT COUNT(DISTINCT district_key) districts,COUNT(*) associations FROM district_soil_zones').fetchone()), 'storage':getattr(c,'source','local')}

def lookup(key):
    with closing(connection()) as c:
        rows=[dict(r) for r in c.execute('''SELECT z.id,z.name,z.description,s.title source,s.url source_url,s.reference source_reference FROM district_soil_zones d JOIN soil_zones z ON d.zone_id=z.id JOIN sources s ON z.source_id=s.id WHERE d.district_key=? ORDER BY z.id''',(key,))]
        mapping=dict(c.execute("SELECT title,url,reference FROM sources WHERE id='zones'").fetchone())
    return {'status':'available' if rows else 'no verified district profile','zones':rows,'mapping_source':mapping,'limitation':'Listed zones may cover only part of the district. This is not a farm soil test or complete soil map. No nutrient values inferred; crop scores are unchanged.'}

def register_soil(app,district_key):
    @app.get('/agriculture/soil')
    def soil(district:str=Query(...,min_length=1,max_length=100)):
        try: return {'district':district,**lookup(district_key(district))}
        except sqlite3.Error as exc: raise HTTPException(503,'Regional soil catalogue unavailable') from exc
