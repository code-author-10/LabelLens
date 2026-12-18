import os
import sqlite3
from contextlib import closing, contextmanager
from pathlib import Path

DB_PATH = Path(os.getenv("APP_DB_PATH", Path(__file__).with_name("app.sqlite3")))


@contextmanager
def db():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(DB_PATH)) as conn, conn:
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys=ON")
        yield conn


def rows(conn, sql, args=()):
    return [dict(row) for row in conn.execute(sql, args).fetchall()]


def one(conn, sql, args=()):
    row = conn.execute(sql, args).fetchone()
    return dict(row) if row is not None else None
