"""Export the installed agriculture catalogues and current market archive to Supabase SQL. No credentials required."""
from pathlib import Path
import sqlite3, os, math
ROOT=Path(__file__).resolve().parent
DATA=ROOT/'agricultural_data'
MARKET=Path(os.getenv('KISSAN_MARKET_DB',str(ROOT/'.data'/'market.sqlite3')))
OUT=DATA/'supabase_agriculture_sync.sql'

def literal(v):
    if v is None: return 'NULL'
    if isinstance(v,(int,float)):
        if not math.isfinite(v): raise ValueError('Nonfinite number')
        return str(v)
    return "'"+str(v).replace("'","''")+"'"

def export(path, table, target, cols, ddl, key, out):
    if not path.is_file(): raise FileNotFoundError(path)
    with sqlite3.connect(path.resolve().as_uri()+'?mode=ro',uri=True) as c:
        rows=c.execute('SELECT '+','.join(cols)+' FROM '+table).fetchall()
    out.write(ddl+';\n')
    update=','.join(f'{x}=EXCLUDED.{x}' for x in cols if x not in key)
    conflict='DO UPDATE SET '+update if update else 'DO NOTHING'
    for i in range(0,len(rows),500):
        out.write('INSERT INTO agriculture.'+target+' ('+','.join(cols)+') VALUES\n'+',\n'.join('('+','.join(map(literal,r))+')' for r in rows[i:i+500])+' ON CONFLICT ('+','.join(key)+') '+conflict+';\n')
    print(target, len(rows))

def main():
    base=(DATA/'supabase_import.sql').read_text(encoding='utf-8').strip()
    assert base.endswith('COMMIT;')
    tmp=OUT.with_suffix('.tmp')
    with tmp.open('w',encoding='utf-8') as out:
        out.write(base[:-7]+'\n')
        export(DATA/'soil_profiles.sqlite3','sources','soil_sources',['id','title','url','reference'],'CREATE TABLE IF NOT EXISTS agriculture.soil_sources(id text primary key,title text not null,url text not null,reference text not null)',['id'],out)
        export(DATA/'soil_profiles.sqlite3','soil_zones','soil_zones',['id','name','description','source_id'],'CREATE TABLE IF NOT EXISTS agriculture.soil_zones(id integer primary key,name text not null,description text not null,source_id text references agriculture.soil_sources(id))',['id'],out)
        export(DATA/'soil_profiles.sqlite3','district_soil_zones','district_soil_zones',['district_key','zone_id','source_id'],'CREATE TABLE IF NOT EXISTS agriculture.district_soil_zones(district_key text not null,zone_id integer references agriculture.soil_zones(id),source_id text references agriculture.soil_sources(id),primary key(district_key,zone_id))',['district_key','zone_id'],out)
        export(DATA/'irrigation.sqlite3','irrigation','irrigation',['district_key','district','potential_thousand_ha','actual_thousand_ha','major_thousand_ha','medium_thousand_ha','minor_lift_thousand_ha'],'CREATE TABLE IF NOT EXISTS agriculture.irrigation(district_key text primary key,district text not null,potential_thousand_ha double precision,actual_thousand_ha double precision,major_thousand_ha double precision,medium_thousand_ha double precision,minor_lift_thousand_ha double precision)',['district_key'],out)
        out.write("COMMENT ON TABLE agriculture.irrigation IS 'Maharashtra Infrastructure Statistics 2021-22 & 2022-23, Table 4.3; 2022-23; thousand hectares; https://mahaces.maharashtra.gov.in/files/publication/Infra2023.pdf';\n")
        export(MARKET,'prices','market_prices',['commodity','district','market','variety','grade','day','price','source'],'CREATE TABLE IF NOT EXISTS agriculture.market_prices(commodity text,district text,market text,variety text,grade text,day date,price double precision,source text,primary key(commodity,district,market,variety,grade,day))',['commodity','district','market','variety','grade','day'],out)
        out.write('CREATE INDEX IF NOT EXISTS market_district_day ON agriculture.market_prices(district,day);\n')
        out.write('REVOKE ALL ON SCHEMA agriculture FROM PUBLIC, anon, authenticated;\nREVOKE ALL ON ALL TABLES IN SCHEMA agriculture FROM PUBLIC, anon, authenticated;\n')
        for t in ['districts','crops','dataset_metadata','production_history','soil_sources','soil_zones','district_soil_zones','irrigation','market_prices']:
            out.write('ALTER TABLE agriculture.'+t+' ENABLE ROW LEVEL SECURITY;\n')
        out.write('COMMIT;\nSELECT (SELECT count(*) FROM agriculture.production_history) production_records,(SELECT count(*) FROM agriculture.market_prices) market_records,(SELECT max(day) FROM agriculture.market_prices) latest_market_date,(SELECT count(distinct district_key) FROM agriculture.district_soil_zones) soil_districts,(SELECT count(*) FROM agriculture.irrigation) irrigation_districts;\n')
    tmp.replace(OUT)
    print('SQL generated:',OUT)
    print('Copy the SQL into Supabase SQL Editor and run. Local backend remains unchanged.')
if __name__=='__main__': main()
