"""Historical state irrigation project statistics, not farm-level water access."""
import sqlite3
from api.agriculture_cloud import open_cloud
from pathlib import Path
from contextlib import closing
from fastapi import Query, HTTPException
DB=Path(__file__).resolve().parents[1]/'agricultural_data'/'irrigation.sqlite3'
SOURCE={'title':'Maharashtra Infrastructure Statistics 2021-22 & 2022-23, Table 4.3, printed page 81','url':'https://mahaces.maharashtra.gov.in/files/publication/Infra2023.pdf#page=94','period':'2022-23','unit':'thousand hectares'}
LIMIT='Historical project-reported areas, not current water availability, unique irrigated land or a percentage of farms. Totals may differ from components due to rounding. Crop rankings are unchanged.'
def connect():
    cloud = open_cloud('irrigation')
    if cloud is not None: return cloud
    c=sqlite3.connect(DB.resolve().as_uri()+'?mode=ro',uri=True); c.row_factory=sqlite3.Row; return c
def coverage():
    with closing(connect()) as c: return {'districts':c.execute('SELECT COUNT(*) FROM irrigation').fetchone()[0],'storage':getattr(c,'source','local'),**SOURCE}
def lookup(key):
    key={'mumbaisub':'mumbaisuburban','sholapur':'solapur','gondiya':'gondia','nasik':'nashik'}.get(key,key)
    with closing(connect()) as c: row=c.execute('SELECT * FROM irrigation WHERE district_key=?',(key,)).fetchone()
    return {'record':dict(row) if row else None,'source':SOURCE,'limitation':LIMIT}
def register_irrigation(app,district_key):
    @app.get('/agriculture/irrigation')
    def irrigation(district:str=Query(...,min_length=1,max_length=100)):
        try: return {'district':district,**lookup(district_key(district))}
        except sqlite3.Error as exc: raise HTTPException(503,'Irrigation catalogue unavailable') from exc
