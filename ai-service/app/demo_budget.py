"""Reserve a conservative upper bound before each billable demo inference attempt."""
import contextvars
import hashlib
import hmac
import math
import os
import sqlite3
import time
import uuid
from contextlib import closing

visit = contextvars.ContextVar("demo_visit", default=None)


def verify_ticket(ticket):
    key = os.environ["DEMO_AI_SIGNING_SECRET"]
    if len(key) < 32:
        raise ValueError("Demo signing key is too short")
    ident, expiry, signature = ticket.split(".")
    uuid.UUID(ident)
    message = f"{ident}.{expiry}"
    expected = hmac.new(key.encode(), message.encode(), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(signature, expected) or int(expiry) <= time.time():
        raise ValueError("Invalid or expired AI ticket")
    return ident, int(expiry)


def reserve(messages, output):
    if visit.get() is None:
        return
    ident, expiry = visit.get()
    # One token per UTF-8 byte plus chat framing bounds text-only provider requests.
    upper = 64 + sum(16 + len(str(m["content"]).encode()) for m in messages) + output
    rate = int(os.environ.get("DEMO_MAX_MICROUSD_PER_TOKEN", "0"))
    if rate <= 0 or expiry <= time.time():
        raise ValueError("Billable demo inference is disabled")
    token_limit = int(os.environ.get("DEMO_TOKEN_BUDGET", "40000"))
    cost_limit = int(os.environ.get("DEMO_COST_BUDGET_MICROUSD", "100000"))
    charge = math.ceil(upper * rate)
    with closing(sqlite3.connect(os.environ["DEMO_BUDGET_DB"], timeout=5)) as db, db:
        db.execute("BEGIN IMMEDIATE")
        db.execute("CREATE TABLE IF NOT EXISTS reservations (visit TEXT PRIMARY KEY, expiry INTEGER, tokens INTEGER, cost INTEGER)")
        db.execute("DELETE FROM reservations WHERE expiry <= ?", (int(time.time()),))
        db.execute("INSERT OR IGNORE INTO reservations VALUES (?, ?, 0, 0)", (ident, expiry))
        updated = db.execute("UPDATE reservations SET tokens=tokens+?, cost=cost+? WHERE visit=? AND tokens+?<=? AND cost+?<=?",
                             (upper, charge, ident, upper, token_limit, charge, cost_limit))
        if updated.rowcount != 1:
            raise ValueError("Demo inference budget exhausted")
