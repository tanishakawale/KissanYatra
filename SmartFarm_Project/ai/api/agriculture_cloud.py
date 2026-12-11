"""Read-only cloud catalogue access; local fallback when connection unavailable."""
import os
from datetime import date, datetime
from contextlib import contextmanager
from collections.abc import Mapping
import sqlite3

class Row:
    def __init__(self, names, values):
        self.names = names
        self.values = tuple(v.isoformat() if isinstance(v, (date, datetime)) else v for v in values)
    def keys(self): return self.names
    def __getitem__(self, key): return self.values[key] if isinstance(key, (int, slice)) else self.values[self.names.index(key)]
    def __iter__(self): return iter(self.values)
    def __len__(self): return len(self.values)

class Cursor:
    def __init__(self, cursor):
        self.cursor = cursor
        self.names = [d.name for d in cursor.description] if cursor.description else []
    def fetchone(self):
        row = self.cursor.fetchone()
        return Row(self.names, row) if row is not None else None
    def fetchall(self): return [Row(self.names, r) for r in self.cursor.fetchall()]
    def __iter__(self): return (Row(self.names, r) for r in self.cursor)

class Connection:
    source = 'supabase'
    def __init__(self, conn, kind): self.conn, self.kind = conn, kind
    def execute(self, sql, params=()):
        if self.kind == 'soil':
            import re
            sql = re.sub(r'\bsources\b', 'soil_sources', sql)
        if self.kind == 'market':
            import re
            sql = re.sub(r'\bprices\b', 'market_prices', sql)
        sql = sql.replace('c.name=? COLLATE NOCASE', 'LOWER(c.name)=LOWER(?)').replace('h.season=? COLLATE NOCASE', 'LOWER(h.season)=LOWER(?)')
        try:
            return Cursor(self.conn.execute(sql.replace('?', '%s'), params))
        except Exception as exc:
            raise sqlite3.OperationalError('Cloud catalogue query failed') from exc
    def close(self): self.conn.close()
    def __enter__(self): return self
    def __exit__(self, *args): self.close()

def open_cloud(kind):
    password = os.getenv('KISSAN_AGRI_DB_PASSWORD')
    if not password: return None
    try:
        import psycopg
        c = psycopg.connect(host=os.getenv('KISSAN_AGRI_DB_HOST','aws-0-ap-southeast-1.pooler.supabase.com'), port=5432, dbname='postgres', user=os.getenv('KISSAN_AGRI_DB_USER','postgres.ojkodcpczkyeiblohvdo'), password=password, sslmode='require', connect_timeout=5, autocommit=True, options='-c default_transaction_read_only=on -c statement_timeout=10000 -c search_path=agriculture')
        try: c.execute('SELECT 1 FROM agriculture.production_history LIMIT 1')
        except Exception:
            c.close(); raise
        return Connection(c,kind)
    except Exception:
        # Never print connection strings or secrets. Local catalogue remains available.
        return None

@contextmanager
def market_connection():
    cloud = open_cloud('market')
    if cloud:
        with cloud: yield cloud
    else:
        from api.market import database
        with database() as local: yield local
