#!/usr/bin/env python3
"""Juniper Pharmacy practice API, for the eMAPT Line practice lab.

A DELIBERATELY VULNERABLE web API. The company, people and data are fictional.
Run it only on your own machine:   pip install flask   then   python3 juniper_api.py
It listens on http://127.0.0.1:5000. From the Android emulator, use http://10.0.2.2:5000.

Planted bugs (spoilers, so read them after you have tried):
  1. POST /api/login builds its SQL by string concatenation: SQL injection login bypass, which hands out a JWT.
  2. GET  /api/user/<id> checks that the JWT is valid, but not that it belongs to <id>: IDOR.
  3. GET  /api/v1/orders?user_id=N is protected only by a static x-api-key that ships in the app: IDOR.
  4. GET  /api/v1/log?user_id=N&loglevel=trace dumps personal data.
  5. GET  /portal/report has two hidden parameters that return different 400 errors (practice ffuf -fs).
"""
import base64, hashlib, hmac, json, os, sqlite3, time
from flask import Flask, jsonify, request, session

app = Flask(__name__)
app.secret_key = "juniper-dev-secret"          # (bonus bug) a weak, hardcoded session secret
JWT_KEY = b"juniper-jwt-2026"
API_KEY = "jp_android_5f2c81d9a4e7"            # the same key is hardcoded in the Juniper Android app
DB = os.path.join(os.path.dirname(os.path.abspath(__file__)), "juniper.db")

USERS = [  # id, username, password, full name, date of birth, phone, role
    (1, "n.adler", "Ju!nip3r-adm", "Nora Adler", "1979-02-14", "+00 555 0101", "pharmacist"),
    (2, "b.okafor", "Bea-2024!", "Bea Okafor", "1990-06-30", "+00 555 0102", "customer"),
    (3, "t.ilie", "Tomas#77", "Tomas Ilie", "1987-11-02", "+00 555 0103", "customer"),
    (4, "m.voss", "TidePool19", "Mara Voss", "1991-04-23", "+00 555 0104", "customer"),
    (5, "r.santos", "Rui.Santos5", "Rui Santos", "1984-09-09", "+00 555 0105", "customer"),
    (6, "k.lindqvist", "Kaja*1995", "Kaja Lindqvist", "1995-01-17", "+00 555 0106", "customer"),
    (7, "h.mweru", "Hana!Mweru", "Hana Mweru", "1972-12-05", "+00 555 0107", "customer"),
    (8, "d.costa", "Dario-28", "Dario Costa", "1999-03-28", "+00 555 0108", "customer"),
    (9, "s.novak", "Novak#68", "Sara Novak", "1968-07-21", "+00 555 0109", "customer"),
    (10, "p.quill", "Quill2001", "Piet Quill", "2001-10-11", "+00 555 0110", "customer"),
]
ORDERS = [(101, 2, "Allergy tablets", "2026-01-04"), (102, 7, "Inhaler, 200 doses", "2026-01-09"),
          (103, 4, "Vitamin D", "2026-01-11"), (104, 7, "Blood pressure monitor", "2026-02-02"),
          (105, 9, "Insulin pen needles", "2026-02-15"), (106, 3, "Plasters", "2026-02-20")]
BRANCHES = {"NW": "North Wharf", "EH": "East Hill"}


def db():
    con = sqlite3.connect(DB)
    con.row_factory = sqlite3.Row
    return con


def seed():
    if os.path.exists(DB):
        os.remove(DB)
    con = db()
    con.execute("CREATE TABLE users (id INTEGER PRIMARY KEY, username TEXT, password TEXT, full_name TEXT, dob TEXT, phone TEXT, role TEXT)")
    con.execute("CREATE TABLE orders (id INTEGER PRIMARY KEY, user_id INTEGER, item TEXT, date TEXT)")
    con.executemany("INSERT INTO users VALUES (?,?,?,?,?,?,?)", USERS)
    con.executemany("INSERT INTO orders VALUES (?,?,?,?)", ORDERS)
    con.commit()
    con.close()


# ── A tiny HS256 JWT, so the lab needs nothing but Flask ──
def b64u(b):
    return base64.urlsafe_b64encode(b).rstrip(b"=").decode()


def jwt_make(claims):
    head = b64u(json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode())
    body = b64u(json.dumps(claims, separators=(",", ":")).encode())
    sig = b64u(hmac.new(JWT_KEY, f"{head}.{body}".encode(), hashlib.sha256).digest())
    return f"{head}.{body}.{sig}"


def jwt_check():
    auth = request.headers.get("Authorization", "")
    parts = auth[7:].split(".") if auth.startswith("Bearer ") else []
    if len(parts) != 3:
        return None
    good = b64u(hmac.new(JWT_KEY, f"{parts[0]}.{parts[1]}".encode(), hashlib.sha256).digest())
    if not hmac.compare_digest(good, parts[2]):
        return None
    return json.loads(base64.urlsafe_b64decode(parts[1] + "=" * (-len(parts[1]) % 4)))


def need_key():
    return request.headers.get("x-api-key") == API_KEY


# ── Bug 1: SQL injection login that returns a JWT ──
@app.post("/api/login")
def login():
    data = request.get_json(silent=True) or {}
    u, p = str(data.get("username", "")), str(data.get("password", ""))
    sql = f"SELECT id, username, role FROM users WHERE username = '{u}' AND password = '{p}'"
    try:
        row = db().execute(sql).fetchone()
    except sqlite3.Error as e:
        return jsonify(error="database error", detail=str(e)), 500   # leaks the SQL error, on purpose
    if not row:
        return jsonify(error="invalid credentials"), 401
    token = jwt_make({"sub": row["id"], "user": row["username"], "role": row["role"], "iat": int(time.time())})
    return jsonify(token=token, user_id=row["id"])


# ── Bug 2: IDOR, a valid token for ANY user id ──
@app.get("/api/user/<int:uid>")
def user(uid):
    if not jwt_check():
        return jsonify(error="missing or bad token"), 401
    row = db().execute("SELECT id, full_name, dob FROM users WHERE id = ?", (uid,)).fetchone()
    return (jsonify(dict(row)), 200) if row else (jsonify(error="no such user"), 404)


# ── Bug 3: a static API key is the only check ──
@app.get("/api/v1/orders")
def orders():
    if not need_key():
        return jsonify(error="missing api key"), 401
    uid = request.args.get("user_id", type=int)
    rows = db().execute("SELECT id, item, date FROM orders WHERE user_id = ?", (uid,)).fetchall()
    return jsonify(user_id=uid, orders=[dict(r) for r in rows])


# ── Bug 4: a trace log level that leaks personal data ──
@app.get("/api/v1/log")
def log():
    if not need_key():
        return jsonify(error="missing api key"), 401
    uid = request.args.get("user_id", type=int)
    level = request.args.get("loglevel", "info")
    out = {"user_id": uid, "level": level, "events": 3}
    if level in ("debug", "trace"):
        out["last_seen"] = "2026-02-21T08:14:03Z"
    if level == "trace":
        row = db().execute("SELECT full_name, dob, phone FROM users WHERE id = ?", (uid,)).fetchone()
        out["context"] = dict(row) if row else None
    return jsonify(out)


# ── Bug 5: a session portal with two hidden parameters ──
@app.post("/portal/login")
def portal_login():
    row = db().execute("SELECT id FROM users WHERE username = ? AND password = ?",
                       (request.form.get("username", ""), request.form.get("password", ""))).fetchone()
    if not row:
        return jsonify(error="invalid credentials"), 401
    session["uid"] = row["id"]
    return jsonify(ok=True)


@app.get("/portal/report")
def report():
    if "uid" not in session:
        return jsonify(error="login required"), 401
    period, branch = request.args.get("period"), request.args.get("branch")
    if period is not None and not (len(period) == 7 and period[4:6] == "-Q" and period[6] in "1234"):
        return jsonify(error="period must look like 2026-Q1"), 400
    if branch is not None and branch not in BRANCHES:
        return jsonify(error="unknown branch code"), 400
    if period and branch:
        return jsonify(branch=BRANCHES[branch], period=period, controlled_items=4, duty_pharmacist="Nora Adler")
    return jsonify(report="weekly summary", items=12)


if __name__ == "__main__":
    seed()
    app.run(host="127.0.0.1", port=5000)
