"""Append dated AGMARKNET mirror records to existing Kissan Yatra archive."""
import argparse, json, math, re, sqlite3
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone, date
from urllib.request import Request, urlopen
from urllib.parse import urlencode
from pathlib import Path
import os
SOURCE='AGMARKNET via India API (api.dharun.dev)'
DB=Path(os.getenv('KISSAN_MARKET_DB',str(Path(__file__).resolve().parent/'.data'/'market.sqlite3')))
def parse(row, day):
    r={re.sub(r'[^a-z0-9]','',k.lower()):v for k,v in row.items()}
    def get(*keys): return next((str(r[k]).strip() for k in keys if r.get(k) is not None),'')
    if get('state','statename').casefold()!='maharashtra': return None
    raw=get('arrivaldate','date','reporteddate')
    d=None
    for fmt in ('%Y-%m-%d','%d/%m/%Y','%d-%m-%Y'):
        try: d=datetime.strptime(raw[:10],fmt).date().isoformat(); break
        except ValueError: pass
    if d!=day: return None
    try: p=float(get('modalprice','modal'))
    except ValueError: return None
    fields=(get('commodity','commodityname'),get('district','districtname'),get('market','marketname'),get('variety'),get('grade'))
    if not all(fields[:3]) or not math.isfinite(p) or p<=0: return None
    return (*fields,d,p,SOURCE)
def fetch(day,district=None):
    params={'state':'Maharashtra','date':day,'limit':1000}
    if district: params['district']=district
    req=Request('https://api.dharun.dev/v1/mandi?'+urlencode(params),headers={'User-Agent':'KissanYatra/1.0','Accept':'application/json'})
    with urlopen(req,timeout=15) as response: payload=json.load(response)
    rows=payload.get('data')
    if isinstance(rows,dict): rows=rows.get('records',rows.get('rows'))
    if not isinstance(rows,list): raise ValueError('Unexpected response format')
    return [v for r in rows if isinstance(r,dict) and (v:=parse(r,day))],len(rows)>=1000

def store(conn, rows):
    grouped={}
    for row in rows: grouped.setdefault(tuple(x.casefold() for x in row[:6]),[]).append(row)
    inserted=0; conflicts=0
    for items in grouped.values():
        row=items[0]
        if len({r[6] for r in items})!=1: conflicts+=1; continue
        existing=conn.execute('SELECT price FROM prices WHERE commodity=? AND district=? AND market=? AND variety=? AND grade=? AND day=?',row[:6]).fetchone()
        if existing:
            conflicts+=int(existing[0]!=row[6]); continue
        if conn.execute('SELECT 1 FROM conflicts WHERE commodity=? AND district=? AND market=? AND variety=? AND grade=? AND day=?',row[:6]).fetchone(): conflicts+=1; continue
        inserted+=conn.execute('INSERT OR IGNORE INTO prices VALUES (?,?,?,?,?,?,?,?)',row).rowcount
    return inserted,conflicts

def main():
    p=argparse.ArgumentParser(); p.add_argument('--days',type=int,default=14,choices=range(1,30)); args=p.parse_args()
    if not DB.is_file(): raise SystemExit('Existing market database not found: '+str(DB))
    today=datetime.now(timezone(timedelta(hours=5,minutes=30))).date()
    days=[str(today-timedelta(days=i)) for i in range(args.days)]
    with sqlite3.connect(DB,timeout=30) as conn:
        before=conn.execute('SELECT COUNT(*),MAX(day) FROM prices').fetchone()
        districts=[r[0] for r in conn.execute('SELECT DISTINCT district FROM prices')]
        # Fetch district-by-district only when statewide limit is reached.
        def run(day):
            try:
                rows,capped=fetch(day)
                if capped:
                    for district in districts:
                        try:
                            extra,cap=fetch(day,district); rows.extend(extra)
                            if cap: print('Partial coverage:',day,district,flush=True)
                        except Exception as e: print('District fetch failed:',day,district,str(e),flush=True)
                return day,rows,capped,None
            except Exception as e: return day,[],False,str(e)
        count=0
        with ThreadPoolExecutor(max_workers=4) as pool:
            for day,rows,capped,error in pool.map(run,days):
                if error: print(day,error,flush=True); continue
                n,c=store(conn,rows); conn.commit(); count+=n
                print(day,'valid rows:',len(rows),'new:',n,'conflicts skipped:',c,'state limit reached:',capped,flush=True)
        after=conn.execute('SELECT COUNT(*),MAX(day) FROM prices').fetchone()
        print('BEFORE:',before,'AFTER:',after,'NEW RECORDS:',count)
        if not count: print('No new records imported; existing archive preserved.')
if __name__=='__main__': main()
