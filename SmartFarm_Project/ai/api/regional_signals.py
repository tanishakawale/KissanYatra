"""Observed local price movement, not demand or production estimates."""
from datetime import timedelta, date
from statistics import median
import sqlite3
from api.market import database
from api.market_forecasting import market_today

# Explicit whole-commodity equivalences; no fuzzy matching of unrelated crops.
ALIASES = {
    "Rice": ("Rice", "Paddy(Dhan)(Common)", "Paddy(Dhan)(Basmati)", "Paddy", "Dhan"),
    "Soyabean": ("Soyabean", "Soybean", "Soya bean"),
    "Cotton(lint)": ("Cotton(lint)", "Cotton lint"),
    "Sugarcane": ("Sugarcane", "Sugar cane"),
    "Maize": ("Maize", "Corn", "Makka"),
    "Arhar/Tur": ("Arhar/Tur", "Arhar (Tur/Red Gram)(Whole)", "Arhar", "Tur", "Red gram", "Pigeon pea", "Pigeonpeas"),
    "Gram": ("Bengal Gram(Gram)(Whole)", "Bengal gram", "Gram", "Chickpea", "Chana"),
    "Wheat": ("Wheat",), "Groundnut": ("Groundnut", "Ground nut", "Peanut"), "Onion": ("Onion",),
    "Bajra": ("Bajra", "Bajra(Pearl Millet/Cumbu)"), "Jowar": ("Jowar", "Jowar(Sorghum)"),
    "Moong(Green Gram)": ("Moong(Green Gram)", "Green Gram (Moong)(Whole)", "Moong", "Green gram"),
    "Urad": ("Urad", "Black Gram (Urd Beans)(Whole)", "Black gram", "Urd"),
    "Banana": ("Banana",), "Grapes": ("Grapes",), "Mango": ("Mango",), "Tomato": ("Tomato",),
    "Castor seed": ("Castor seed", "Castor Seed"), "Linseed": ("Linseed",), "Niger seed": ("Niger seed",),
    "Ragi": ("Ragi", "Ragi (Finger Millet)"), "Rapeseed &Mustard": ("Rapeseed &Mustard", "Mustard", "Rapeseed"),
    "Safflower": ("Safflower",), "Sesamum": ("Sesamum", "Sesame", "Sesamum(Sesame,Gingelly,Til)"),
    "Sunflower": ("Sunflower",), "Tobacco": ("Tobacco",),
}

def commodity_key(value):
    return ''.join(c for c in str(value).casefold() if c.isalnum())

def matched_names(names, crop):
    allowed = {commodity_key(x) for x in ALIASES.get(crop, ())}
    return [n for n in names if commodity_key(n) in allowed]


def district_key(value):
    key = ''.join(c for c in value.casefold() if c.isalnum())
    return {"aurangabad":"chhatrapatisambhajinagar", "sambhajinagar":"chhatrapatisambhajinagar", "ahmednagar":"ahilyanagar", "ahmadnagar":"ahilyanagar", "osmanabad":"dharashiv", "bid":"beed", "buldana":"buldhana"}.get(key,key)

def summarize(rows, today, historical=False):
    # Compare the same market, variety and grade, not mixed price levels.
    groups = {}
    for commodity, district, market, variety, grade, day, price in rows:
        groups.setdefault((commodity, district, market, variety, grade), []).append((day, price))
    result = {}
    split = (today-timedelta(days=7)).isoformat()
    fresh = (today-timedelta(days=3)).isoformat()
    for crop, aliases in ALIASES.items():
        changes = []
        for key, items in groups.items():
            if not matched_names([key[0]], crop) or max(d for d,p in items) < fresh:
                continue
            recent = [p for d,p in items if d > split]
            prior = [p for d,p in items if d <= split]
            if len(recent)>=3 and len(prior)>=3 and median(prior)>0:
                changes.append(100*(median(recent)/median(prior)-1))
        if changes:
            change = round(median(changes), 2)
            result[crop] = dict(status="Historical price movement" if historical else "Observed price movement", change_percent=change,
                comparable_series=len(changes), trend="Rising" if change>2 else "Falling" if change< -2 else "Stable",
                as_of=max(d for key, items in groups.items() if matched_names([key[0]], crop) for d,p in items if d <= today.isoformat()), source="Local AGMARKNET archive", note="Not a forecast or demand estimate")
    return result

def market_signals(district):
    today = market_today()
    try:
        with database() as conn:
            names = [r[0] for r in conn.execute('SELECT DISTINCT district FROM prices') if district_key(r[0])==district_key(district)]
            if not names: return {crop: dict(status="No market records for this district") for crop in ALIASES}
            placeholders = ','.join('?' for _ in names)
            rows = conn.execute(f'''SELECT commodity,district,market,variety,grade,day,price FROM prices
                WHERE district IN ({placeholders}) AND day>? AND day<=?''',
                (*names,(today-timedelta(days=14)).isoformat(),today.isoformat())).fetchall()
            recent = summarize(rows,today)
            available = [r[0] for r in conn.execute(f"SELECT DISTINCT commodity FROM prices WHERE district IN ({placeholders})", names)]
            # Fall back to a dated historical comparison for missing crops only.
            for crop, aliases in ALIASES.items():
                
                matches = matched_names(available, crop)
                if not matches:
                    recent[crop] = dict(status='Cotton lint price unavailable; raw cotton is a different product' if crop == 'Cotton(lint)' else 'No matching commodity in district archive')
                    continue
                ap = ','.join('?' for _ in matches)
                args = (*names,*matches,today.isoformat())
                where = f'district IN ({placeholders}) AND commodity IN ({ap}) AND day<=?'
                last = conn.execute(f'SELECT MAX(day) FROM prices WHERE {where}',args).fetchone()[0]
                if not last: continue
                anchor = date.fromisoformat(last)
                old = conn.execute(f'SELECT commodity,district,market,variety,grade,day,price FROM prices WHERE {where} AND day>?',(*args,(anchor-timedelta(days=14)).isoformat())).fetchall()
                historical = summarize(old,anchor,historical=True)
                if crop not in recent:
                    if crop in historical: recent[crop] = historical[crop]
                    else: recent[crop] = dict(status=f'Matched {", ".join(matches)}; not enough comparable prices; last report {last}')
                # Latest reported quote per exact commodity/market/variety/grade.
                quotes = conn.execute(f"""SELECT commodity,district,market,variety,grade,day,price,source FROM prices p
                    WHERE {where} AND day=(SELECT MAX(q.day) FROM prices q WHERE q.commodity=p.commodity AND q.district=p.district AND q.market=p.market AND q.variety=p.variety AND q.grade=p.grade AND q.day<=?)
                    ORDER BY day DESC,market,commodity,variety,grade LIMIT 5""", (*args,today.isoformat())).fetchall()
                recent[crop]['latest_prices'] = [dict(zip(('commodity','district','market','variety','grade','date','price','source'), row)) for row in quotes]
                recent[crop]['price_unit'] = 'INR/quintal (AGMARKNET modal price)' 
        return recent
    except sqlite3.Error:
        return {crop: dict(status="Market archive unavailable") for crop in ALIASES}
