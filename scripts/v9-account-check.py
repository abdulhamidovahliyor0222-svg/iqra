#!/usr/bin/env python3
"""End-to-end proof that DELETE /api/account removes everything, R2 bytes included.

    python3 scripts/v9-account-check.py

The sequence, all against the live Worker and the live D1/R2:
  1. create a throwaway account + session row directly in D1
  2. upload a file through POST /api/files, post to Jamoa, issue a certificate
  3. confirm the R2 object exists (Cloudflare API, prefix `users/{id}/`)
  4. call DELETE /api/account with the wrong confirmation — must be refused
  5. call it with the right one — must delete
  6. confirm every row and every object is gone

Needs CLOUDFLARE_API_TOKEN in the environment and the account id below to match;
`wrangler` is used for the D1 rows the test writes itself.
"""
import hashlib
import json
import os
import secrets
import subprocess
import sys
import time
import urllib.error
import urllib.request

API = os.environ.get("API_URL", "https://kiip-uzbek-api.allen-ali.workers.dev").rstrip("/")
ACCOUNT = "de73aec6d2ef019c46bf2406deb3f538"
BUCKET = "kiip-uzbek-uploads"
TOKEN = os.environ.get("CLOUDFLARE_API_TOKEN", "")
NODE = "/workspace/tools/node/bin"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def d1(sql):
    out = subprocess.run(
        [f"{NODE}/npx", "wrangler", "d1", "execute", "kiip-uzbek-db", "--remote", "--json", "--command", sql],
        cwd=os.path.join(ROOT, "worker"),
        capture_output=True,
        text=True,
        env={**os.environ, "PATH": f"{NODE}:{os.environ.get('PATH', '')}"},
    )
    text = out.stdout
    start = text.find("[")
    if start < 0:
        raise SystemExit(f"d1 failed: {out.stdout[-400:]} {out.stderr[-400:]}")
    return json.loads(text[start:])[0]


def count(table, where):
    return d1(f"SELECT COUNT(*) AS n FROM {table} WHERE {where}")["results"][0]["n"]


def r2_keys(prefix):
    if not TOKEN:
        return None
    req = urllib.request.Request(
        f"https://api.cloudflare.com/client/v4/accounts/{ACCOUNT}/r2/buckets/{BUCKET}/objects?prefix={prefix}&per_page=100",
        headers={"Authorization": f"Bearer {TOKEN}"},
    )
    with urllib.request.urlopen(req, timeout=20) as res:
        body = json.loads(res.read().decode())
    return [o.get("key") for o in body.get("result", [])]


def api(path, token, method="GET", body=None, raw=None, ctype="application/json"):
    data = raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
    req = urllib.request.Request(API + path, data=data, method=method)
    # Cloudflare's browser-integrity rule (1010) refuses Python's default agent on this zone.
    req.add_header(
        "User-Agent",
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
    )
    req.add_header("Authorization", f"Bearer {token}")
    if data is not None:
        req.add_header("Content-Type", ctype)
    try:
        with urllib.request.urlopen(req, timeout=30) as res:
            return res.status, json.loads(res.read().decode() or "{}")
    except urllib.error.HTTPError as e:
        raw_body = e.read().decode(errors="replace")
        try:
            return e.code, json.loads(raw_body)
        except json.JSONDecodeError:
            return e.code, {"raw": raw_body[:300]}


checks = []


def check(name, ok, detail=""):
    checks.append(bool(ok))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""))


def main():
    token = secrets.token_urlsafe(32)
    session_id = hashlib.sha256(token.encode()).hexdigest()
    uid = "v9del-" + secrets.token_hex(6)
    email = f"v9del-{int(time.time())}@iqra-test.local"
    now = int(time.time() * 1000)
    d1(
        "INSERT INTO users (id,email,name,password_hash,created_at,email_verified,handle,referral_code,is_demo) "
        f"VALUES ('{uid}','{email}','V9 Delete Test','',{now},1,'v9del_{secrets.token_hex(2)}','v9{secrets.token_hex(3)}',0);"
    )
    d1(f"INSERT INTO sessions (token,user_id,expires_at,created_at) VALUES ('{session_id}','{uid}',{now + 3600000},{now});")
    print(f"throwaway account {email} ({uid})")

    # 2 · a file, a post and a certificate, all through the public API.
    boundary = "----v9check"
    payload = (
        f"--{boundary}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"v9-delete.txt\"\r\n"
        "Content-Type: text/plain\r\n\r\n"
        "iqra v9 deletion check\r\n"
        f"--{boundary}\r\nContent-Disposition: form-data; name=\"purpose\"\r\n\r\nstudy\r\n--{boundary}--\r\n"
    ).encode()
    status, body = api("/api/files", token, "POST", raw=payload, ctype=f"multipart/form-data; boundary={boundary}")
    check("file uploads", status == 200 and body.get("ok"), f"{status} {body}")
    status, body = api("/api/social/posts", token, "POST", {"kind": "note", "title": "v9 delete check", "body": "temporary"})
    check("post is created", status == 200 and body.get("ok"), str(status))
    status, body = api("/api/certificates", token, "POST", {"examType": "KIIP", "score": 80, "maxScore": 100, "title": "v9"})
    check("certificate is issued", status == 200 and body.get("ok"), str(status))

    keys = r2_keys(f"users/{uid}/")
    if keys is None:
        print("… no CLOUDFLARE_API_TOKEN: R2 listing skipped")
    else:
        check("the uploaded object is in R2", len(keys) == 1, str(keys))

    check("rows exist before deletion", count("user_files", f"user_id='{uid}'") == 1 and count("social_posts", f"user_id='{uid}'") == 1)

    # 4 · the wrong confirmation is refused, and nothing is deleted.
    status, body = api("/api/account", token, "DELETE", {"confirm": "ochirish"})
    check("wrong confirmation refused", status == 400 and body.get("error") == "confirm_required", f"{status} {body.get('error')}")
    check("account still there after a refused call", count("users", f"id='{uid}'") == 1)

    # 5 · the real one.
    status, body = api("/api/account", token, "DELETE", {"confirm": email})
    check("account deletion succeeds", status == 200 and body.get("deleted") is True, f"{status} {json.dumps(body)[:160]}")
    print("   server reported:", json.dumps({k: body.get(k) for k in ("filesRemoved", "rowsRemoved")}))

    # 6 · nothing left.
    for table, where in (
        ("users", f"id='{uid}'"),
        ("sessions", f"user_id='{uid}'"),
        ("user_files", f"user_id='{uid}'"),
        ("user_state", f"user_id='{uid}'"),
        ("placements", f"user_id='{uid}'"),
        ("vault_keys", f"user_id='{uid}'"),
        ("ai_threads", f"user_id='{uid}'"),
        ("ai_messages", f"user_id='{uid}'"),
        ("social_posts", f"user_id='{uid}'"),
        ("social_stories", f"user_id='{uid}'"),
        ("social_comments", f"user_id='{uid}'"),
        ("social_likes", f"user_id='{uid}'"),
        ("social_follows", f"follower_id='{uid}' OR following_id='{uid}'"),
        ("social_blocks", f"blocker_id='{uid}' OR blocked_id='{uid}'"),
        ("certificates", f"user_id='{uid}'"),
        ("contact_messages", f"email='{email}'"),
    ):
        check(f"{table} cleared", count(table, where) == 0, str(count(table, where)))
    if keys is not None:
        left = r2_keys(f"users/{uid}/")
        check("every R2 object deleted", left == [], str(left))

    status, body = api("/api/auth/me", token)
    check("the deleted session no longer answers", status == 401, str(status))

    print(f"\n{sum(checks)}/{len(checks)} checks passed")
    if not all(checks):
        sys.exit(1)


if __name__ == "__main__":
    main()
