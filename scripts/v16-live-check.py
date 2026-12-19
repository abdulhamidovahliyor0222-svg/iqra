#!/usr/bin/env python3
"""Live verification of the v16 release on https://iqra.useclasspilot.com.

    python3 scripts/v16-live-check.py --phase all

What it proves
  api         security headers (nosniff · DENY · referrer), strict CORS allowlist, cache-control on
              config + static catalog, /api/auth/identities auth gate, link/start URLs + OAuth state
              triplet, identities list/unlink against D1, upload magic-byte validation.
  desktop     1440×900: Bugun D-Day banner → modal (steps + KIIP in Busan), Sinov KIIP → 81/85 gap
              calculator (incl. oral <3 override) + Oral Rubric Coach (3/5 vs 5/5 간접화법),
              OralExam per-prompt rubric, Mashq rubric + textbook map, Settings Linked accounts,
              EN + Night pass, zero errors, zero horizontal overflow.
  mobile      390×844: Floating Frosted-Glass Pill Dock (26px dock → 19px pill), Bugun banner,
              Sinov coach, Settings linked accounts; UZ + EN and Day + Night; zero overflow.
  landing     Landing footer + Auth screen Privacy policy / Terms modals in UZ and EN.

The script creates throwaway accounts in D1 (wrangler) and deletes them afterwards.
"""
import argparse
import hashlib
import json
import os
import re
import secrets
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NODE = "/workspace/tools/node/bin"
CHROME = os.environ.get("CHROME_BIN", "/workspace/tools/bin/chrome-headless-shell")
BASE = os.environ.get("APP_URL", "https://iqra.useclasspilot.com").rstrip("/") + "/"
API = os.environ.get("API_URL", "https://kiip-uzbek-api.allen-ali.workers.dev").rstrip("/")
OUT = os.path.join(ROOT, "screenshots", "v16")
DOWNLOADS = os.path.normpath(os.path.join(ROOT, "..", "..", "downloads"))
os.makedirs(OUT, exist_ok=True)
os.makedirs(DOWNLOADS, exist_ok=True)

checks: list = []
errors: list = []


def check(name, ok, detail=""):
    checks.append((name, bool(ok)))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""))


def env():
    e = dict(os.environ)
    e["PATH"] = NODE + ":" + e.get("PATH", "/usr/bin:/bin")
    return e


def d1(sql: str):
    out = subprocess.run(
        [f"{NODE}/npx", "wrangler", "d1", "execute", "kiip-uzbek-db", "--remote", "--json", "--command", sql],
        cwd=ROOT,
        capture_output=True,
        text=True,
        env=env(),
    )
    if out.returncode != 0:
        raise SystemExit(f"d1 failed: {out.stdout[-400:]} {out.stderr[-400:]}")
    data = json.loads(out.stdout[out.stdout.find("["):])
    return data[0].get("results", []) if isinstance(data, list) else []


def make_user(tag: str):
    now = int(time.time() * 1000)
    token = secrets.token_urlsafe(32)
    sid = hashlib.sha256(token.encode()).hexdigest()
    uid = f"v16{tag}-" + secrets.token_hex(5)
    email = f"v16{tag}-{now}-{secrets.token_hex(2)}@iqra-test.local"
    # password_hash is a non-empty placeholder so «unlink» passes the last-way-in guard.
    d1(
        "INSERT INTO users (id,email,name,handle,password_hash,created_at,email_verified,referral_code) "
        f"VALUES ('{uid}','{email}','V16 Check','.{uid[5:15]}','pbkdf2$5000$c2FsdA==$aGFzaA==',{now},1,'{secrets.token_hex(4)}');"
    )
    d1(f"INSERT INTO sessions (token,user_id,expires_at,created_at) VALUES ('{sid}','{uid}',{now + 7200000},{now});")
    d1(
        "INSERT OR REPLACE INTO placements (user_id,stage,score,tier,answers_json,updated_at) "
        f"VALUES ('{uid}',3,70,'standard','[]',{now});"
    )
    return {"uid": uid, "email": email, "token": token}


def drop_user(user):
    u = user["uid"]
    for sql in (
        f"DELETE FROM user_identities WHERE user_id='{u}';",
        f"DELETE FROM social_comments WHERE user_id='{u}' OR post_id IN (SELECT id FROM social_posts WHERE user_id='{u}');",
        f"DELETE FROM social_likes WHERE user_id='{u}' OR post_id IN (SELECT id FROM social_posts WHERE user_id='{u}');",
        f"DELETE FROM social_posts WHERE user_id='{u}';",
        f"DELETE FROM social_stories WHERE user_id='{u}';",
        f"DELETE FROM social_follows WHERE follower_id='{u}' OR following_id='{u}';",
        f"DELETE FROM sessions WHERE user_id='{u}';",
        f"DELETE FROM placements WHERE user_id='{u}';",
        f"DELETE FROM user_state WHERE user_id='{u}';",
        f"DELETE FROM user_files WHERE user_id='{u}';",
        f"DELETE FROM users WHERE id='{u}';",
    ):
        try:
            d1(sql)
        except SystemExit:
            pass


def purge_qa():
    try:
        rows = d1("SELECT id FROM users WHERE id LIKE 'v16%' OR email LIKE '%@iqra-test.local';")
    except SystemExit:
        return
    for r in rows or []:
        try:
            drop_user({"uid": r["id"]})
        except Exception:
            pass


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def raw_http(url, method="GET", headers=None, body=None, timeout=20):
    opener = urllib.request.build_opener(NoRedirect)
    req = urllib.request.Request(url, data=body, method=method, headers=headers or {"User-Agent": "Mozilla/5.0 IqraQA"})
    try:
        with opener.open(req, timeout=timeout) as res:
            return res.status, dict(res.headers), res.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, dict(e.headers), e.read().decode("utf-8", "replace")


def api_json(path, method="GET", token=None, payload=None):
    headers = {"User-Agent": "Mozilla/5.0 IqraQA", "Origin": "https://iqra.useclasspilot.com", "Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    body = json.dumps(payload).encode() if payload is not None else None
    status, hdrs, text = raw_http(f"{API}{path}", method=method, headers=headers, body=body)
    try:
        return status, hdrs, json.loads(text)
    except Exception:
        return status, hdrs, {"_raw": text[:300]}


def attach(page, label):
    page.on("console", lambda m: errors.append(f"[{label}] console.{m.type}: {m.text}") if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(f"[{label}] pageerror: {e}"))


def overflow(page) -> int:
    try:
        return page.evaluate("() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth)")
    except Exception:
        return 0


def page_text(page) -> str:
    try:
        return page.evaluate("() => document.body.innerText")
    except Exception:
        return ""


def sign_in(page, token):
    page.goto(BASE, wait_until="domcontentloaded")
    page.evaluate(f"localStorage.clear(); localStorage.setItem('kiip-uz.token.v1', {json.dumps(token)});")
    page.reload(wait_until="domcontentloaded")
    try:
        page.wait_for_selector("[data-testid='primary-cta']", timeout=18000)
    except Exception:
        pass
    page.wait_for_timeout(1300)


TAB_LABEL = {"bugun": "Bugun|Today", "mashq": "Mashq|Practice", "sinov": "Sinov|Exam", "natija": "Natija|Results", "jamoa": "Jamoa|Community"}


def goto_tab(page, key):
    tb = page.locator(f"[data-testid='tab-{key}']").first
    try:
        if tb.is_visible():
            tb.click(timeout=5000)
            page.wait_for_timeout(450)
            return
    except Exception:
        pass
    page.locator("[data-testid='sidebar'] nav button").filter(has_text=re.compile(TAB_LABEL[key])).first.click(timeout=6000)
    page.wait_for_timeout(450)


def open_settings(page, mobile=False):
    if mobile:
        page.locator("[data-testid='open-settings']").first.click(timeout=8000)
    else:
        page.locator("[data-testid='sidebar-profile']").first.click(timeout=8000)
    page.wait_for_timeout(700)


def close_settings(page):
    page.locator("[data-testid='settings'] header button").first.click()
    page.wait_for_timeout(500)


def set_track(page, track, mobile=False):
    open_settings(page, mobile=mobile)
    page.locator(f"[data-testid='settings-track-{track}']").first.click(timeout=6000)
    page.wait_for_timeout(450)
    close_settings(page)
    page.wait_for_timeout(450)


def set_lang(page, lang, mobile=False):
    open_settings(page, mobile=mobile)
    page.locator(f"[data-testid='settings-uilang-{lang}']").first.click(timeout=6000)
    page.wait_for_timeout(450)
    close_settings(page)
    page.wait_for_timeout(350)


def set_range(page, testid, value):
    page.evaluate(
        """([tid, v]) => {
          const el = document.querySelector(`[data-testid='${tid}']`);
          if (!el) return;
          const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
          setter.call(el, String(v));
          el.dispatchEvent(new Event('input', { bubbles: true }));
          el.dispatchEvent(new Event('change', { bubbles: true }));
        }""",
        [testid, value],
    )
    page.wait_for_timeout(250)


# ── phases ───────────────────────────────────────────────────────────────────


def phase_api(browser):
    user = make_user("api")
    try:
        # 1 · headers & cache on the app and the API
        st, hdrs, _ = raw_http(BASE)
        low = {k.lower(): v for k, v in hdrs.items()}
        check("[api] app: X-Frame-Options DENY", low.get("x-frame-options") == "DENY", low.get("x-frame-options", "missing"))
        check("[api] app: X-Content-Type-Options nosniff + Referrer-Policy strict", low.get("x-content-type-options") == "nosniff" and low.get("referrer-policy") == "strict-origin-when-cross-origin")
        st, cfg_hdrs, cfg = api_json("/api/auth/config")
        lowc = {k.lower(): v for k, v in cfg_hdrs.items()}
        check("[api] API replies carry nosniff · DENY · referrer", lowc.get("x-content-type-options") == "nosniff" and lowc.get("x-frame-options") == "DENY" and lowc.get("referrer-policy") == "strict-origin-when-cross-origin")
        check("[api] /api/auth/config has Cache-Control public max-age=300", "public" in lowc.get("cache-control", "") and "max-age=300" in lowc.get("cache-control", ""), lowc.get("cache-control", ""))
        check("[api] config advertises google + kakao + telegram availability", cfg.get("google") is True and cfg.get("kakaoEnabled") is True and cfg.get("telegram") is True, json.dumps({k: cfg.get(k) for k in ("google", "kakao", "telegram")}))

        # 2 · strict CORS + OAuth redirect allowlist: an unlisted origin is never reflected
        st, eh, _ = raw_http(f"{API}/api/auth/config", headers={"User-Agent": "Mozilla/5.0 IqraQA", "Origin": "https://evil.pages.dev"})
        elow = {k.lower(): v for k, v in eh.items()}
        check("[api] CORS: evil.pages.dev gets no Access-Control-Allow-Origin", "access-control-allow-origin" not in elow, str(elow.get("access-control-allow-origin")))
        st, eh2, _ = raw_http(f"{API}/api/auth/config", headers={"User-Agent": "Mozilla/5.0 IqraQA", "Origin": "https://other.useclasspilot.com"})
        check("[api] CORS: other.useclasspilot.com gets no ACAO", "access-control-allow-origin" not in {k.lower() for k in eh2})
        st, okh, _ = raw_http(f"{API}/api/auth/config", headers={"User-Agent": "Mozilla/5.0 IqraQA", "Origin": "https://iqra.useclasspilot.com"})
        check("[api] CORS: iqra.useclasspilot.com is allowed", {k.lower(): v for k, v in okh.items()}.get("access-control-allow-origin") == "https://iqra.useclasspilot.com")
        st, ph, _ = raw_http(f"{BASE}badges/badge-streak-3d.png")
        check("[api] static catalog art cached (badges max-age=604800)", "max-age=604800" in {k.lower(): v for k, v in ph.items()}.get("cache-control", ""), {k.lower(): v for k, v in ph.items()}.get("cache-control", ""))

        # 3 · identities gate + API lifecycle
        st, _, body = api_json("/api/auth/identities")
        check("[api] GET /api/auth/identities without a session → 401", st == 401)
        st, _, body = api_json("/api/auth/identities", token=user["token"])
        check("[api] identities list is empty for a fresh account", st == 200 and body.get("ok") and body.get("identities") == [] and body.get("available", {}).get("google") is True, json.dumps(body)[:140])
        check("[api] identities advertises Email availability + primaryEmail for a real-email account", body.get("available", {}).get("email") is True and body.get("primaryEmail") == user["email"], json.dumps({k: body.get(k) for k in ("available", "primaryEmail")})[:120])
        # #10714 · one-tap Email link: the account's own verified address becomes an email identity
        st, _, body = api_json("/api/auth/link/email", method="POST", token=user["token"], payload={})
        em_ids = [i for i in (body.get("identities") or []) if i.get("provider") == "email"]
        check("[api] POST /api/auth/link/email links the account email (one tap)", st == 200 and body.get("ok") is True and any(i.get("email") == user["email"] for i in em_ids), json.dumps(body)[:120])
        st, _, body = api_json("/api/auth/link/unlink", method="POST", token=user["token"], payload={"provider": "email"})
        check("[api] unlink(email) removes the email identity when another method exists", st == 200 and all(i.get("provider") != "email" for i in (body.get("identities") or [])))

        # link/start: short-lived HMAC ticket inside the OAuth state
        st, _, body = api_json("/api/auth/link/start", method="POST", token=user["token"], payload={"provider": "google", "from": "https://iqra.useclasspilot.com"})
        gurl = body.get("url", "")
        check("[api] link/start(google) returns a /api/auth/google?link=… URL", st == 200 and "/api/auth/google?link=" in gurl, gurl[:90])
        if gurl:
            st, hdrs, _ = raw_http(gurl)
            loc = {k.lower(): v for k, v in hdrs.items()}.get("location", "")
            state = urllib.parse.parse_qs(urllib.parse.urlparse(loc).query).get("state", [""])[0]
            parts = state.split(".")
            check("[api] Google link start → 302 to accounts.google.com with a 3-part state (nonce.origin.linkToken)", st == 302 and loc.startswith("https://accounts.google.com/") and len(parts) == 3 and "~" in parts[2], f"{st} parts={len(parts)} :: {loc[:70]}")
            check("[api] state origin part decodes to iqra.useclasspilot.com", parts[1] and urllib.parse.unquote(parts[1]) != "" and __import__("base64").urlsafe_b64decode(parts[1] + "=" * (-len(parts[1]) % 4)).decode() == "https://iqra.useclasspilot.com")
        st, _, body = api_json("/api/auth/link/start", method="POST", token=user["token"], payload={"provider": "kakao", "from": "https://iqra.useclasspilot.com"})
        kurl = body.get("url", "")
        check("[api] link/start(kakao) returns a /api/auth/kakao?link=… URL", st == 200 and "/api/auth/kakao?link=" in kurl, kurl[:90])
        if kurl:
            st, hdrs, _ = raw_http(kurl)
            loc = {k.lower(): v for k, v in hdrs.items()}.get("location", "")
            state = urllib.parse.parse_qs(urllib.parse.urlparse(loc).query).get("state", [""])[0]
            check("[api] Kakao link start → 302 to kauth.kakao.com with the 3-part state", st == 302 and loc.startswith("https://kauth.kakao.com/") and len(state.split(".")) == 3, f"{st} :: {loc[:70]}")
        # a link URL for a foreign origin must not be honoured: from is allowlist-checked
        st, _, body = api_json("/api/auth/link/start", method="POST", token=user["token"], payload={"provider": "google", "from": "https://evil.example"})
        gurl2 = body.get("url", "")
        if gurl2:
            st, hdrs, _ = raw_http(gurl2)
            loc = {k.lower(): v for k, v in hdrs.items()}.get("location", "")
            state = urllib.parse.parse_qs(urllib.parse.urlparse(loc).query).get("state", [""])[0]
            parts = state.split(".")
            decoded_origin = urllib.parse.unquote(__import__("base64").urlsafe_b64decode(parts[1] + "=" * (-len(parts[1]) % 4)).decode()) if parts[1] else ""
            check("[api] foreign ?from= is ignored — the state origin stays an allowlisted app origin", len(parts) == 3 and "evil.example" not in decoded_origin and decoded_origin in ("", "https://iqra.useclasspilot.com"), decoded_origin)

        # callback with a bad state never redirects anywhere but our canonical origin
        st, hdrs, _ = raw_http(f"{API}/api/auth/google/callback?code=x&state=forged")
        loc = {k.lower(): v for k, v in hdrs.items()}.get("location", "")
        check("[api] Google callback with a forged state → /?auth=state on iqra.useclasspilot.com", st == 302 and loc.startswith("https://iqra.useclasspilot.com/?auth=state"), loc[:80])

        # identities: seed one Google row in D1 → list shows it → unlink removes it
        now = int(time.time() * 1000)
        d1(f"INSERT INTO user_identities (id,user_id,provider,provider_user_id,email,display_name,created_at) VALUES ('v16id-{user['uid']}','{user['uid']}','google','google-sub-qa','qa@iqra-test.local','QA Google',{now});")
        st, _, body = api_json("/api/auth/identities", token=user["token"])
        ids = body.get("identities", [])
        check("[api] identities list shows the linked Google row (no raw provider id leaked)", any(i.get("provider") == "google" and i.get("email") == "qa@iqra-test.local" for i in ids) and "google-sub-qa" not in json.dumps(ids), json.dumps(ids)[:120])
        st, _, body = api_json("/api/auth/link/unlink", method="POST", token=user["token"], payload={"provider": "google"})
        rows = d1(f"SELECT COUNT(*) AS n FROM user_identities WHERE user_id='{user['uid']}';")
        check("[api] unlink(google) removes the identity row", st == 200 and body.get("ok") is True and int(rows[0]["n"]) == 0, json.dumps(body)[:100])

        # 5 · Telegram bot upgrade: setMyCommands pushed cleanly (#10587)
        st, _, body = api_json("/api/telegram/commands", method="POST", token=user["token"])
        check("[api] POST /api/telegram/commands → Telegram setMyCommands accepted (8 commands incl. /oral)", st == 200 and body.get("ok") is True and body.get("synced") is True and body.get("commands") == ["start", "menu", "quiz", "oral", "words", "review", "stats", "app"], json.dumps(body)[:140])
        bot_src = open(os.path.join(ROOT, "worker", "src", "telegramBot.ts"), encoding="utf-8").read()
        check("[api] persistent ReplyKeyboard: is_persistent + resize_keyboard + the 6 buttons", ('is_persistent: true' in bot_src) and ('resize_keyboard: true' in bot_src) and all(b in bot_src for b in ('📅 Bugungi dars', '⚡️ Kunlik Quiz (+10 XP)', '🗣 KIIP Guvohnoma / Oral', '📚 Soʻzlar & Takror', '📊 Natijam', '🚀 Iqra ilovasi')))

        # 4 · upload validation: extension↔mime and magic bytes
        boundary = "----iqrav16" + secrets.token_hex(6)
        def multipart(filename, mime, content):
            b = []
            b.append(f"--{boundary}".encode())
            b.append(f'Content-Disposition: form-data; name="name"'.encode())
            b.append(b"")
            b.append(filename.encode())
            b.append(f"--{boundary}".encode())
            b.append(f'Content-Disposition: form-data; name="file"; filename="{filename}"'.encode())
            b.append(f"Content-Type: {mime}".encode())
            b.append(b"")
            b.append(content)
            b.append(f"--{boundary}--".encode())
            b.append(b"")
            return b"\r\n".join(b)

        def upload(filename, mime, content):
            headers = {
                "User-Agent": "Mozilla/5.0 IqraQA",
                "Origin": "https://iqra.useclasspilot.com",
                "Authorization": f"Bearer {user['token']}",
                "Content-Type": f"multipart/form-data; boundary={boundary}",
            }
            st, _, text = raw_http(f"{API}/api/files", method="POST", headers=headers, body=multipart(filename, mime, content))
            try:
                return st, json.loads(text)
            except Exception:
                return st, {"_raw": text[:200]}

        st, body = upload("fake.pdf", "application/pdf", b"this is not a pdf at all")
        check("[api] upload: a .pdf whose bytes are not %PDF → 415 file_content_mismatch", st == 415 and body.get("error") == "file_content_mismatch", f"{st} {body.get('error')}")
        st, body = upload("fake.png", "application/pdf", b"\x89PNG\r\n\x1a\nfake")
        check("[api] upload: ext↔mime mismatch (.png as application/pdf) → 415", st == 415 and body.get("error") == "file_type_not_allowed", f"{st} {body.get('error')}")
        st, body = upload("evil.exe", "application/octet-stream", b"MZ....")
        check("[api] upload: disallowed extension → 415", st == 415 and body.get("error") == "file_type_not_allowed", f"{st} {body.get('error')}")
        png1x1 = bytes.fromhex("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082")
        st, body = upload("ok.png", "image/png", png1x1)
        ok_id = (body.get("file") or {}).get("id") if isinstance(body, dict) else None
        check("[api] upload: a real 1×1 PNG is accepted (≤20 MB, allowlisted)", st == 200 and body.get("ok") is True and bool(ok_id), f"{st} {str(body)[:100]}")
        if ok_id:
            st, _, _ = raw_http(f"{API}/api/files/{ok_id}", method="DELETE", headers={"User-Agent": "Mozilla/5.0 IqraQA", "Origin": "https://iqra.useclasspilot.com", "Authorization": f"Bearer {user['token']}"})
            check("[api] uploaded QA file is deleted", st == 200)
    finally:
        drop_user(user)


def check_dock(page, label):
    info = page.evaluate(
        """() => {
          const dock = document.querySelector("[data-testid='dock']");
          const pill = document.querySelector("[data-testid='dock-active-pill']");
          if (!dock) return null;
          const ds = getComputedStyle(dock);
          const ps = pill ? getComputedStyle(pill) : null;
          const r = dock.getBoundingClientRect();
          return {
            radius: ds.borderTopLeftRadius, blur: ds.backdropFilter || ds.webkitBackdropFilter,
            pillRadius: ps ? ps.borderTopLeftRadius : null, pillTab: pill ? pill.closest('button')?.getAttribute('data-testid') : null,
            tabs: dock.querySelectorAll('button[data-testid^=tab-]').length,
            bottom: Math.round(window.innerHeight - r.bottom), left: Math.round(r.left), right: Math.round(window.innerWidth - r.right), width: Math.round(r.width),
          };
        }"""
    )
    check(f"[{label}] Floating Glass Dock: 26px dock, backdrop-blur, 5 tabs", bool(info) and info["radius"] == "26px" and "blur" in (info["blur"] or "") and info["tabs"] == 5, json.dumps(info)[:160])
    check(f"[{label}] dock active pill is the 19px concentric radius", bool(info) and info["pillRadius"] == "19px", str(info.get("pillRadius") if info else None))
    check(f"[{label}] dock floats with safe-area margin and stays inside the viewport", bool(info) and info["bottom"] >= 8 and info["left"] >= 8 and info["right"] >= 8, json.dumps(info)[:120] if info else "missing")
    return info


def phase_desktop(browser):
    user = make_user("dt")
    try:
        ctx = browser.new_context(viewport={"width": 1440, "height": 900})
        page = ctx.new_page()
        attach(page, "desktop")
        sign_in(page, user["token"])
        check("[desktop] signed in on Bugun (no landing page)", page.locator("[data-testid='primary-cta']").count() == 1 and "Bepul boshlash" not in page_text(page))

        # ── Bugun: D-Day banner → modal → dismiss
        page.evaluate("() => localStorage.removeItem('iqra.kiip2027.round1.dismissed.v1')")
        page.reload(wait_until="domcontentloaded")
        page.wait_for_selector("[data-testid='primary-cta']", timeout=15000)
        page.wait_for_timeout(900)
        banner = page.locator("[data-testid='kiip-dday-banner']").first
        check("[desktop] Bugun shows the 2027 KIIP D-Day banner", banner.count() == 1 and banner.get_attribute("data-phase") in ("upcoming", "open"))
        btext = banner.inner_text() if banner.count() else ""
        check("[desktop] banner carries 22–26 Dec, 09:00, kiiptest.org, 4,175 seats and the socinet pre-steps", all(s in btext for s in ("22", "26", "09:00", "kiiptest.org", "4,175", "회원상세정보확인", "단계배정")), btext.replace("\n", " | ")[:160])
        page.locator("[data-testid='kiip-dday-open']").first.click()
        page.wait_for_timeout(500)
        modal = page.locator("[data-testid='kiip-dday-modal']")
        mtext = modal.inner_text() if modal.count() else ""
        check("[desktop] banner opens the guide modal (steps + KIIP in Busan)", modal.count() == 1 and "KIIP in Busan" in mtext and "회원상세정보확인" in mtext and "단계배정" in mtext and "kiiptest.org" in mtext)
        check("[desktop] Busan card: any ARC holder, Kyungsung Univ, Dongmyung Univ, Pyeonghwa Church, 1345", all(s in mtext for s in ("ARC", "Kyungsung University", "051-663-5638", "Dongmyung University", "051-629-3415", "평화교회", "1345")), mtext.replace("\n", " | ")[:200])
        page.locator("[data-testid='kiip-dday-modal-close']").first.click()
        page.wait_for_timeout(900)
        check("[desktop] modal closes", page.locator("[data-testid='kiip-dday-modal']").count() == 0)
        page.locator("[data-testid='kiip-dday-dismiss']").first.click()
        page.wait_for_timeout(400)
        check("[desktop] banner dismisses in one tap and remembers it", page.locator("[data-testid='kiip-dday-banner']").count() == 0 and page.evaluate("() => localStorage.getItem('iqra.kiip2027.round1.dismissed.v1')") == "1")
        page.reload(wait_until="domcontentloaded")
        page.wait_for_selector("[data-testid='primary-cta']", timeout=15000)
        page.wait_for_timeout(800)
        check("[desktop] dismissed banner stays hidden after reload", page.locator("[data-testid='kiip-dday-banner']").count() == 0)
        page.evaluate("() => localStorage.removeItem('iqra.kiip2027.round1.dismissed.v1')")
        page.reload(wait_until="domcontentloaded")
        page.wait_for_selector("[data-testid='primary-cta']", timeout=15000)
        page.wait_for_timeout(800)
        check("[desktop] Bugun: 0 horizontal overflow", overflow(page) == 0, f"{overflow(page)}px")

        # ── KIIP track → Sinov: gap calculator + oral rubric coach
        set_track(page, "kiip")
        goto_tab(page, "sinov")
        page.wait_for_timeout(600)
        check("[desktop] Sinov (KIIP) shows the compact D-Day banner", page.locator("[data-testid='kiip-dday-banner']").count() == 1)
        page.locator("[data-testid='seg-sinov-mode-ogzaki']").first.click()
        page.wait_for_timeout(600)
        check("[desktop] Sinov KIIP · Og‘zaki shows the 81/85 gap calculator", page.locator("[data-testid='gap-calculator']").count() == 1)
        # oral < 3 override
        set_range(page, "gap-oral", 2)
        check("[desktop] gap calculator: oral 2 → Level 0 override warning + status", page.locator("[data-testid='gap-override']").count() == 1 and ("0-daraja" in page.locator("[data-testid='gap-status']").inner_text() or "Level 0" in page.locator("[data-testid='gap-status']").inner_text()))
        # 60 + 15 = 75 → 6 to 81
        set_range(page, "gap-oral", 15)
        set_range(page, "gap-written", 60)
        gtxt = page.locator("[data-testid='gap-calculator']").inner_text()
        check("[desktop] gap calculator: 60+15=75 → 6 short of 81, 4 questions / 2 oral tasks", page.locator("[data-testid='gap-total']").inner_text().startswith("75") and "6" in gtxt and "4" in gtxt and "2" in gtxt, gtxt.replace("\n", " | ")[:120])
        # 66 + 15 = 81 → Level 5; 65 + 20 = 85 → exemption
        set_range(page, "gap-written", 66)
        check("[desktop] gap calculator: 66+15=81 → Level 5 reached", "5-daraja" in page.locator("[data-testid='gap-status']").inner_text() or "Level 5" in page.locator("[data-testid='gap-status']").inner_text())
        set_range(page, "gap-written", 65)
        set_range(page, "gap-oral", 20)
        check("[desktop] gap calculator: 65+20=85 → exemption (skip Level 5 class)", "85" in page.locator("[data-testid='gap-status']").inner_text())

        coach = page.locator("[data-testid='sinov-rubric-wrap'] [data-testid='oral-rubric-coach']")
        check("[desktop] Oral Rubric Coach is on Sinov (KIIP · Og‘zaki)", coach.count() == 1)
        ctext = coach.inner_text() if coach.count() else ""
        check("[desktop] coach explains 3/5 adequate vs 5/5 near-native (간접화법)", "3/5" in ctext and "5/5" in ctext and "간접화법" in ctext)
        page.locator("[data-testid='rubric-tab-a2']").first.click()
        page.wait_for_timeout(350)
        cmp_el = page.locator("[data-testid='oral-rubric-compare']")
        cmp3 = cmp_el.inner_text()
        check("[desktop] per-prompt compare shows the 3/5 adequate model answer", "3/5" in cmp3 and "도서관은 월요일에 문을 닫습니다" in cmp3, cmp3.replace("\n", " | ")[:120])
        page.locator("[data-testid='seg-rubric-a2-5']").first.click()
        page.wait_for_timeout(350)
        cmp5 = cmp_el.inner_text()
        check("[desktop] switching to 5/5 shows the near-native 간접화법 answer", "5/5" in cmp5 and "-다고 합니다" in cmp5 and cmp5 != cmp3, cmp5.replace("\n", " | ")[:160])
        check("[desktop] Sinov coach: 0 horizontal overflow", overflow(page) == 0, f"{overflow(page)}px")

        # screenshot: desktop oral coach (rubric 5/5 visible, gap calculator above)
        page.evaluate("() => document.querySelector(\"[data-testid='sinov-gap-wrap']\")?.scrollIntoView({ block: 'start' })")
        page.wait_for_timeout(500)
        page.screenshot(path=os.path.join(DOWNLOADS, "iqra-v16-oral-coach-desktop.png"))

        # ── OralExam: per-prompt rubric (read + task) + score-screen gap calculator
        page.locator("[data-testid='sinov-mode'] ~ * button, [data-testid='sinov-mode'] ~ * [role='button']").count()  # no-op guard
        # open the first oral set row (its accessible name starts with «Og‘zaki suhbat»)
        row = page.locator("button[aria-label^='Og‘zaki suhbat']").first
        row.scroll_into_view_if_needed()
        row.click()
        page.wait_for_timeout(800)
        check("[desktop] OralExam opens on the read-aloud stage with its 3/5 vs 5/5 rubric", page.locator("[data-testid='oral-read-rubric']").count() == 1 and "3/5" in page.locator("[data-testid='oral-read-rubric']").inner_text())
        page.locator("[aria-label$='bahosi 4 ball']").first.click()
        page.wait_for_timeout(300)
        page.locator("button:has-text('Keyingi: 2-topshiriq')").first.click()
        page.wait_for_timeout(600)
        page.locator("button:has-text('NAMUNA JAVOB')").first.click()
        page.wait_for_timeout(500)
        rt = page.locator("[data-testid='oral-task-rubric']")
        check("[desktop] OralExam task shows the per-prompt rubric inside NAMUNA JAVOB", rt.count() == 1 and "3/5" in rt.inner_text())
        page.locator("[data-testid='oral-task-rubric'] [data-testid='seg-rubric-a2-5']").first.click()
        page.wait_for_timeout(500)
        rt5 = rt.inner_text()
        check("[desktop] OralExam task rubric 5/5 uses 간접화법 (-다고 합니다)", "5/5" in rt5 and "-다고 합니다" in rt5, rt5.replace("\n", " | ")[:120])
        # leave the oral exam: task screen back → read stage back → Sinov
        page.locator("button[aria-label='Orqaga']").first.click()
        page.wait_for_timeout(900)
        page.locator("button[aria-label='Orqaga']").first.click()
        page.wait_for_timeout(900)

        # ── Mashq: rubric coach (KIIP) + textbook map 0–5
        goto_tab(page, "mashq")
        page.wait_for_timeout(600)
        check("[desktop] Mashq (KIIP) shows OralRubricCoach + TextbookMap", page.locator("[data-testid='mashq-rubric-coach']").count() == 1 and page.locator("[data-testid='mashq-textbook-map']").count() == 1)
        page.locator("[data-testid='textbook-level-5']").first.click()
        page.wait_for_timeout(400)
        tbook = page.locator("[data-testid='mashq-textbook-map'] [data-testid='textbook-detail']").inner_text()
        check("[desktop] textbook map level 5 = 한국사회이해 with hours + themes", "한국사회이해" in tbook and "70" in tbook and "헌법과 기본권" in tbook, tbook.replace("\n", " | ")[:120])
        page.locator("[data-testid='textbook-level-1']").first.click()
        page.wait_for_timeout(400)
        tbook1 = page.locator("[data-testid='mashq-textbook-map'] [data-testid='textbook-detail']").inner_text()
        check("[desktop] textbook map levels 0–4 = 한국어와 한국문화", "한국어와 한국문화 초급 1" in tbook1 and "100" in tbook1, tbook1.replace("\n", " | ")[:100])
        check("[desktop] Mashq: 0 horizontal overflow", overflow(page) == 0, f"{overflow(page)}px")

        # ── Settings: Linked accounts
        now = int(time.time() * 1000)
        open_settings(page)
        check("[desktop] Settings has the «Ulangan hisoblar» accordion (8 cards)", page.locator("[data-testid='settings-accordion-ulanish']").count() == 1 and page.locator("[data-testid^='settings-accordion-']").count() == 8, str(page.locator("[data-testid^='settings-accordion-']").count()))
        page.locator("[data-testid='settings-accordion-ulanish']").first.click()
        page.wait_for_timeout(600)
        ltext = page.locator("[data-testid='settings-section-ulanish']").inner_text()
        check("[desktop] linked accounts lists Google, KakaoTalk, Telegram and Email", all(s in ltext for s in ("Google", "KakaoTalk", "Telegram", "Email")) and all(page.locator(f"[data-testid='identity-row-{p}']").count() == 1 for p in ("google", "kakao", "telegram", "email")))
        check("[desktop] fresh account shows all four as not linked with Connect buttons", all(page.locator(f"[data-testid='identity-link-{p}']").count() == 1 for p in ("google", "kakao", "telegram", "email")))
        # #10714 · one-tap Email connect from the Settings UI
        page.locator("[data-testid='identity-link-email']").first.click()
        page.wait_for_timeout(700)
        check("[desktop] one-tap Email connect links the account email in the UI", user["email"] in page.locator("[data-testid='identity-status-email']").inner_text() and page.locator("[data-testid='identity-unlink-email']").count() == 1, page.locator("[data-testid='identity-status-email']").inner_text())
        page.locator("[data-testid='identity-unlink-email']").first.click()
        page.wait_for_timeout(700)
        d1(f"INSERT INTO user_identities (id,user_id,provider,provider_user_id,email,display_name,created_at) VALUES ('v16dt-{user['uid']}','{user['uid']}','google','dt-sub','ali.qa@gmail.com','Ali QA',{now});")
        page.locator("[data-testid='identity-refresh']").first.click()
        page.wait_for_timeout(700)
        stxt = page.locator("[data-testid='identity-status-google']").inner_text()
        check("[desktop] Refresh shows the linked Google account (email) + Unlink", "ali.qa@gmail.com" in stxt and page.locator("[data-testid='identity-unlink-google']").count() == 1, stxt)
        page.locator("[data-testid='identity-unlink-google']").first.click()
        page.wait_for_timeout(800)
        rows = d1(f"SELECT COUNT(*) AS n FROM user_identities WHERE user_id='{user['uid']}';")
        check("[desktop] Unlink removes the Google identity (UI + D1)", int(rows[0]["n"]) == 0 and page.locator("[data-testid='identity-link-google']").count() == 1)

        # ── English + Night pass across Bugun / Sinov / Mashq / Settings
        page.locator("[data-testid='settings-accordion-til']").first.click()
        page.wait_for_timeout(600)
        page.locator("[data-testid='settings-uilang-en']").first.click()
        page.wait_for_timeout(500)
        etxt = page_text(page)
        check("[desktop] EN: Settings shows «Linked accounts»", "Linked accounts" in etxt and "Ulangan hisoblar" not in etxt)
        close_settings(page)
        page.locator("[data-testid='app-theme-toggle-desktop']").first.click()
        page.wait_for_timeout(700)
        theme = page.evaluate("() => document.documentElement.getAttribute('data-theme')")
        check("[desktop] Night mode turns on", theme == "dark", str(theme))
        goto_tab(page, "bugun")
        page.wait_for_timeout(700)
        ebugun = page_text(page)
        check("[desktop] EN Bugun: D-Day banner text is English", ("Registration opens" in ebugun or "Registration is OPEN" in ebugun) and "Ro‘yxatdan o‘tish" not in ebugun)
        check("[desktop] EN Bugun (Night): 0 overflow", overflow(page) == 0, f"{overflow(page)}px")
        goto_tab(page, "sinov")
        page.wait_for_timeout(600)
        page.locator("[data-testid='seg-sinov-mode-ogzaki']").first.click()
        page.wait_for_timeout(700)
        esinov = page_text(page)
        check("[desktop] EN Sinov: gap calculator + rubric coach in English", "GAP CALCULATOR" in esinov and "ORAL · RUBRIC COACH" in esinov and ("3/5 · adequate" in esinov or "adequate" in esinov), esinov[:120].replace("\n", " | "))
        check("[desktop] EN Sinov (Night): 0 overflow", overflow(page) == 0, f"{overflow(page)}px")
        goto_tab(page, "mashq")
        page.wait_for_timeout(700)
        emashq = page_text(page)
        check("[desktop] EN Mashq: textbook map in English", "KIIP TEXTBOOK MAP" in emashq and "Which official book does each level use?" in emashq)
        page.screenshot(path=os.path.join(OUT, "desktop-mashq-en-night.png"))
        check("[desktop] EN Mashq (Night): 0 overflow", overflow(page) == 0, f"{overflow(page)}px")
        # #10714 · Jamoa shows ONE Akhliyor entry (merged prod account), not 3–4 duplicates
        goto_tab(page, "jamoa")
        page.wait_for_timeout(2200)
        board = page.locator("[data-testid='speaking-leaderboard']")
        btext = board.inner_text() if board.count() else ""
        jtext = page_text(page)
        check("[desktop] Jamoa leaderboard lists Akhliyor exactly once (no 4 duplicates)", btext.count("Akhliyor") == 1 and ".akhliyor" not in jtext and "알리" not in jtext and "kakao_5260819697" not in jtext and "ali_muhammad" not in jtext, btext.replace("\n", " | ")[:220])
        check("[desktop] EN Jamoa (Night): 0 overflow", overflow(page) == 0, f"{overflow(page)}px")
        ctx.close()
    finally:
        drop_user(user)


def phase_mobile(browser):
    user = make_user("mb")
    try:
        ctx = browser.new_context(viewport={"width": 390, "height": 844})
        page = ctx.new_page()
        attach(page, "mobile")
        sign_in(page, user["token"])
        page.evaluate("() => localStorage.removeItem('iqra.kiip2027.round1.dismissed.v1')")
        page.reload(wait_until="domcontentloaded")
        page.wait_for_selector("[data-testid='primary-cta']", timeout=15000)
        page.wait_for_timeout(1000)

        info = check_dock(page, "mobile")
        check("[mobile] dock-active-pill sits in «Bugun» by default", bool(info) and info["pillTab"] == "tab-bugun", str(info.get("pillTab") if info else None))
        page.locator("[data-testid='tab-mashq']").first.click()
        page.wait_for_timeout(500)
        info2 = page.evaluate("""() => { const p = document.querySelector("[data-testid='dock-active-pill']"); return p ? p.closest('button')?.getAttribute('data-testid') : null; }""")
        check("[mobile] pill slides to the tapped tab with the crossfade icon", info2 == "tab-mashq")
        page.locator("[data-testid='tab-bugun']").first.click()
        page.wait_for_timeout(600)

        check("[mobile] Bugun shows the D-Day banner", page.locator("[data-testid='kiip-dday-banner']").count() == 1)
        check("[mobile] Bugun (UZ · Day): 0 horizontal overflow", overflow(page) == 0, f"{overflow(page)}px")
        page.screenshot(path=os.path.join(DOWNLOADS, "iqra-v16-bugun-390.png"))
        page.screenshot(path=os.path.join(OUT, "bugun-390-uz-day.png"))

        # KIIP → Sinov mobile
        set_track(page, "kiip", mobile=True)
        goto_tab(page, "sinov")
        page.wait_for_timeout(600)
        check("[mobile] Sinov compact D-Day banner", page.locator("[data-testid='kiip-dday-banner']").count() == 1)
        page.locator("[data-testid='seg-sinov-mode-ogzaki']").first.click()
        page.wait_for_timeout(600)
        check("[mobile] Sinov coach + gap calculator fit 390 with 0 overflow", page.locator("[data-testid='gap-calculator']").count() == 1 and page.locator("[data-testid='oral-rubric-coach']").count() == 1 and overflow(page) == 0, f"{overflow(page)}px")
        page.locator("[data-testid='sinov-rubric-wrap']").first.scroll_into_view_if_needed()
        page.wait_for_timeout(500)
        page.screenshot(path=os.path.join(OUT, "sinov-oral-coach-390.png"))

        # Settings → Linked accounts (mobile, seeded google row for the screenshot)
        now = int(time.time() * 1000)
        d1(f"INSERT INTO user_identities (id,user_id,provider,provider_user_id,email,display_name,created_at) VALUES ('v16mb-{user['uid']}','{user['uid']}','google','mb-sub','ali.qa@gmail.com','Ali QA',{now});")
        open_settings(page, mobile=True)
        page.locator("[data-testid='settings-accordion-ulanish']").first.scroll_into_view_if_needed()
        page.locator("[data-testid='settings-accordion-ulanish']").first.click()
        page.wait_for_timeout(800)
        page.locator("[data-testid='identity-row-google']").first.scroll_into_view_if_needed()
        page.wait_for_timeout(400)
        stxt = page.locator("[data-testid='identity-status-google']").inner_text()
        check("[mobile] Linked accounts shows the connected Google row on a 390 screen (4 rows incl. Email)", "ali.qa@gmail.com" in stxt and page.locator("[data-testid='identity-row-telegram']").count() == 1 and page.locator("[data-testid='identity-row-email']").count() == 1)
        check("[mobile] Settings linked accounts: 0 horizontal overflow", overflow(page) == 0, f"{overflow(page)}px")
        page.screenshot(path=os.path.join(DOWNLOADS, "iqra-v16-settings-linking-390.png"))
        page.screenshot(path=os.path.join(OUT, "settings-linking-390-uz-day.png"))

        # EN + Night on mobile
        page.locator("[data-testid='settings-accordion-til']").first.scroll_into_view_if_needed()
        page.locator("[data-testid='settings-accordion-til']").first.click()
        page.wait_for_timeout(600)
        page.locator("[data-testid='settings-uilang-en']").first.scroll_into_view_if_needed()
        page.locator("[data-testid='settings-uilang-en']").first.click()
        page.wait_for_timeout(500)
        check("[mobile] EN: Linked accounts section translated", "Linked accounts" in page_text(page))
        page.locator("[data-testid='settings-accordion-ulanish']").first.scroll_into_view_if_needed()
        page.locator("[data-testid='settings-accordion-ulanish']").first.click()
        page.wait_for_timeout(700)
        page.locator("[data-testid='identity-row-google']").first.scroll_into_view_if_needed()
        page.wait_for_timeout(300)
        page.locator("[data-testid='settings-theme-toggle']").first.click()
        page.wait_for_timeout(700)
        check("[mobile] Night mode on in Settings", page.evaluate("() => document.documentElement.getAttribute('data-theme')") == "dark")
        page.screenshot(path=os.path.join(OUT, "settings-linking-390-en-night.png"))
        close_settings(page)
        page.wait_for_timeout(500)
        goto_tab(page, "bugun")
        page.wait_for_timeout(700)
        check("[mobile] EN · Night Bugun banner is English", ("Registration opens" in page_text(page) or "Registration is OPEN" in page_text(page)))
        check("[mobile] EN · Night Bugun: 0 overflow", overflow(page) == 0, f"{overflow(page)}px")
        page.screenshot(path=os.path.join(OUT, "bugun-390-en-night.png"))
        goto_tab(page, "sinov")
        page.wait_for_timeout(600)
        page.locator("[data-testid='seg-sinov-mode-ogzaki']").first.click()
        page.wait_for_timeout(700)
        check("[mobile] EN · Night Sinov: 0 overflow + English coach", overflow(page) == 0 and "ORAL · RUBRIC COACH" in page_text(page), f"{overflow(page)}px")
        goto_tab(page, "mashq")
        page.wait_for_timeout(700)
        check("[mobile] EN · Night Mashq: 0 overflow + textbook map", overflow(page) == 0 and page.locator("[data-testid='mashq-textbook-map']").count() == 1, f"{overflow(page)}px")
        goto_tab(page, "natija")
        page.wait_for_timeout(700)
        check("[mobile] EN · Night Natija: 0 overflow", overflow(page) == 0, f"{overflow(page)}px")
        goto_tab(page, "jamoa")
        page.wait_for_timeout(2200)
        check("[mobile] EN · Night Jamoa: 0 overflow", overflow(page) == 0, f"{overflow(page)}px")
        mboard = page.locator("[data-testid='speaking-leaderboard']")
        mbtext = mboard.inner_text() if mboard.count() else ""
        check("[mobile] Jamoa leaderboard lists Akhliyor exactly once (#10714)", mbtext.count("Akhliyor") == 1 and ".akhliyor" not in page_text(page) and "알리" not in page_text(page), mbtext.replace("\n", " | ")[:180])
        ctx.close()
    finally:
        drop_user(user)


def phase_landing(browser):
    ctx = browser.new_context(viewport={"width": 390, "height": 844})
    page = ctx.new_page()
    attach(page, "landing")
    page.goto(BASE, wait_until="domcontentloaded")
    page.evaluate("() => localStorage.clear()")
    page.reload(wait_until="domcontentloaded")
    page.wait_for_selector("[data-testid='landing-footer']", timeout=15000)
    page.wait_for_timeout(800)
    check("[landing] footer has Privacy + Terms buttons", page.locator("[data-testid='footer-privacy']").count() == 1 and page.locator("[data-testid='footer-terms']").count() == 1)
    page.locator("[data-testid='footer-privacy']").first.scroll_into_view_if_needed()
    page.locator("[data-testid='footer-privacy']").first.click()
    page.wait_for_timeout(600)
    sheet = page.locator("[data-testid='info-sheet-privacy']")
    check("[landing] Privacy Policy modal opens from the footer (UZ)", sheet.count() == 1 and "Maxfiylik siyosati" in sheet.inner_text())
    page.locator("[data-testid='info-close']").first.click()
    page.wait_for_timeout(400)
    page.locator("[data-testid='footer-terms']").first.click()
    page.wait_for_timeout(600)
    sheet = page.locator("[data-testid='info-sheet-terms']")
    check("[landing] Terms modal opens from the footer (UZ)", sheet.count() == 1 and "Foydalanish shartlari" in sheet.inner_text())
    page.locator("[data-testid='info-close']").first.click()
    page.wait_for_timeout(400)
    # switch to English on the landing and check again
    en_btn = page.locator("[data-testid='landing-lang-en'], button:has-text('English')").first
    if en_btn.count():
        en_btn.click()
        page.wait_for_timeout(500)
    page.locator("[data-testid='footer-privacy']").first.click()
    page.wait_for_timeout(600)
    sheet = page.locator("[data-testid='info-sheet-privacy']")
    ptxt = sheet.inner_text() if sheet.count() else ""
    check("[landing] EN: Privacy modal title reads «Privacy policy»", sheet.count() == 1 and ("Privacy policy" in ptxt or "Privacy" in ptxt) and "Maxfiylik" not in ptxt, ptxt[:80])
    page.locator("[data-testid='info-close']").first.click()
    page.wait_for_timeout(400)

    # Auth screen legal links
    page.locator("[data-testid='landing-start']").first.click()
    page.wait_for_timeout(700)
    check("[landing] Auth screen shows the legal row (UZ)", page.locator("[data-testid='auth-legal']").count() == 1 and page.locator("[data-testid='auth-privacy']").count() == 1 and page.locator("[data-testid='auth-terms']").count() == 1)
    page.locator("[data-testid='auth-privacy']").first.click()
    page.wait_for_timeout(500)
    asheet = page.locator("[data-testid='info-sheet-privacy']")
    check("[landing] Auth privacy modal opens", asheet.count() == 1)
    page.locator("[data-testid='info-close']").first.click()
    page.wait_for_timeout(300)
    page.locator("[data-testid='auth-terms']").first.click()
    page.wait_for_timeout(500)
    check("[landing] Auth terms modal opens", page.locator("[data-testid='info-sheet-terms']").count() == 1)
    page.locator("[data-testid='info-close']").first.click()
    page.wait_for_timeout(300)
    page.screenshot(path=os.path.join(OUT, "auth-legal-390.png"))
    check("[landing] 0 horizontal overflow", overflow(page) == 0, f"{overflow(page)}px")

    # #10888 · footer at 390px: flush-left links, balanced 2 columns, no centered 44px boxes, legal links not covered
    page.locator("[data-testid='auth-back']").first.click()
    page.wait_for_timeout(900)
    page.wait_for_selector("[data-testid='footer-legal-privacy']", state="attached", timeout=10000)
    page.locator("[data-testid='footer-legal-privacy']").scroll_into_view_if_needed()
    page.wait_for_timeout(700)
    f = page.evaluate("""() => {
      const foot = document.querySelector("[data-testid='landing-footer']");
      const links = [...foot.querySelectorAll('button, a')].filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
      const bad = [];
      for (const el of links) {
        const s = getComputedStyle(el);
        const isCta = el.getAttribute('data-testid') === 'footer-contact-cta';
        if (s.textAlign === 'center' || s.justifyContent === 'center') bad.push((el.innerText || '').trim().slice(0, 20) + ' centered');
        const hex = parseFloat(s.paddingLeft) + parseFloat(s.paddingRight);
        if (hex > 0.5 && !isCta) bad.push((el.innerText || '').trim().slice(0, 20) + ' px=' + hex);
      }
      const grid = [...foot.querySelectorAll('div')].find((d) => getComputedStyle(d).gridTemplateColumns.split(' ').length === 2 && d.querySelector('.footer-link'));
      let cols = [0, 0];
      if (grid) {
        const gr = grid.getBoundingClientRect(); const mid = gr.left + gr.width / 2;
        for (const el of grid.querySelectorAll('.footer-link')) { const r = el.getBoundingClientRect(); cols[r.left < mid ? 0 : 1] += 1; }
      }
      const leg = document.querySelector("[data-testid='footer-legal-privacy']");
      let covered = null;
      if (leg) { const r = leg.getBoundingClientRect(); const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); covered = top ? (top === leg || leg.contains(top) || top.contains(leg)) : false; }
      const over = [...foot.querySelectorAll('*')].filter((el) => { const r = el.getBoundingClientRect(); return r.right > window.innerWidth + 1 || r.left < -1; }).length;
      const gridLeft = grid ? [...grid.querySelectorAll('.footer-link')].map((el) => Math.round(el.getBoundingClientRect().left)) : [];
      return { total: links.length, bad: bad.slice(0, 6), cols, covered, over, gridLeft };
    }""")
    check("[landing] footer links/buttons are all flush-left (no centered text, no horizontal padding boxes)", f["total"] >= 12 and len(f["bad"]) == 0, f"{f['total']} links; issues={f['bad']}")
    check("[landing] footer mobile columns are balanced (2 cols, 6 links each, no empty right column)", f["cols"][0] >= 6 and f["cols"][1] >= 6 and abs(f["cols"][0] - f["cols"][1]) <= 1, str(f["cols"]))
    check("[landing] footer Privacy/Terms legal links are on-screen and uncovered by the floating AI Ustoz button; no footer overflow", f["covered"] is True and f["over"] == 0 and overflow(page) == 0, f"covered={f['covered']} over={f['over']}")
    # anchor geometry proof: each column shares one left edge
    lefts = f.get("gridLeft") or []
    col_edges = sorted(set(lefts))
    check("[landing] footer grid links share two clean left edges (x≈20 and x≈203), no ragged offsets", len(col_edges) == 2 and col_edges[0] == 20 and 198 <= col_edges[1] <= 210, str(col_edges))
    page.screenshot(path=os.path.join(OUT, "footer-390-final-en.png"))
    ctx.close()


def phase_prod(browser):
    """#10714 · Akhliyor's duplicate accounts were merged into ONE canonical row in prod D1."""
    rows = d1(
        "SELECT id FROM users WHERE email IN ('abdulkhamidovakhliyor@gmail.com','abdulhamidovahliyor0222@gmail.com') "
        "OR handle IN ('uzb','akhliyor','ali_muhammad','kakao_5260819697') OR telegram_id = '609448848' OR kakao_id = '5260819697';"
    )
    canonical = "65611620-ecbe-45f1-a2e3-41208e0af7df"
    check("[prod] exactly ONE Akhliyor account in prod users", len(rows) == 1 and rows[0]["id"] == canonical, str([r["id"] for r in rows]))
    ids = d1(f"SELECT provider, provider_user_id, email FROM user_identities WHERE user_id = '{canonical}' ORDER BY provider;")
    provs = [r["provider"] for r in ids]
    check("[prod] canonical account carries identities: email x2 + kakao + telegram", provs.count("email") == 2 and "kakao" in provs and "telegram" in provs and any(r["provider_user_id"] == "609448848" for r in ids) and any(r["provider_user_id"] == "5260819697" for r in ids), str(provs))
    stats = d1("SELECT u.name, u.handle, s.xp, s.streak FROM user_stats s JOIN users u ON u.id = s.user_id WHERE LOWER(u.name) = 'akhliyor';")
    check("[prod] Jamoa leaderboard source has exactly ONE Akhliyor row (highest kept: 26 XP · 3 days)", len(stats) == 1 and stats[0]["handle"] == "uzb" and int(stats[0]["xp"]) == 26 and int(stats[0]["streak"]) == 3, json.dumps(stats, ensure_ascii=False))
    posts = d1("SELECT COUNT(*) AS n FROM social_posts WHERE user_id = '" + canonical + "';")
    sessions = d1("SELECT COUNT(*) AS n FROM sessions WHERE user_id = '" + canonical + "';")
    check("[prod] both posts + merged sessions follow the canonical user_id", int(posts[0]["n"]) == 2 and int(sessions[0]["n"]) >= 9, f"posts={posts[0]['n']} sessions={sessions[0]['n']}")
    dup_ids = ["0beff566-6220-4aa0-85cd-5b6467f49222", "2eee2e71-eac2-468f-9ed0-f59ca86f6d90", "df20d196-f819-43fd-b5cd-5b91d47f2db1"]
    left = d1("SELECT COUNT(*) AS n FROM users WHERE id IN ('" + "','".join(dup_ids) + "');")
    check("[prod] duplicate user rows are deleted", int(left[0]["n"]) == 0)


def phase_motion(browser):
    """v16.1 · crisp spring motion: tactile press scale, scroll-triggered section springs, dock pill spring, reduced-motion path."""
    ctx = browser.new_context(viewport={"width": 390, "height": 844})
    page = ctx.new_page()
    attach(page, "motion")
    page.goto(BASE, wait_until="domcontentloaded")
    page.evaluate("() => localStorage.clear()")
    page.reload(wait_until="domcontentloaded")
    page.wait_for_selector("[data-testid='landing-start']", timeout=15000)
    page.wait_for_timeout(900)

    # 1 · Landing hero CTA: spring press (scale down on pointer-down, spring back on release)
    cta = page.locator("[data-testid='landing-start']").first
    style = page.evaluate("() => { const s = getComputedStyle(document.querySelector(\"[data-testid='landing-start']\")); return { tf: s.transitionTimingFunction, td: s.transitionDuration }; }")
    check("[motion] .tap uses the spring release curve cubic-bezier(0.34, 1.56, 0.64, 1)", "cubic-bezier(0.34, 1.56, 0.64, 1)" in style["tf"], style["tf"][:70])
    box = cta.bounding_box()
    page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
    page.mouse.down()
    page.wait_for_timeout(200)
    press_scale = page.evaluate("() => { const m = new DOMMatrixReadOnly(getComputedStyle(document.querySelector(\"[data-testid='landing-start']\")).transform); return m.a; }")
    page.mouse.move(4, 4)  # release away from the button so no click / navigation happens
    page.mouse.up()
    page.wait_for_timeout(900)
    release_scale = page.evaluate("() => { const m = new DOMMatrixReadOnly(getComputedStyle(document.querySelector(\"[data-testid='landing-start']\")).transform); return m.a; }")
    check("[motion] Landing primary CTA squashes on press (scale < 0.98) and springs back to 1", press_scale < 0.985 and abs(release_scale - 1) < 0.02, f"down={press_scale:.3f} up={release_scale:.3f}")

    # 2 · scroll-triggered section reveal: below-fold ScrollReveal starts hidden (opacity 0) and springs in on scroll
    reveal = page.evaluate("""() => {
      const els = [...document.querySelectorAll('[data-reveal]')];
      const below = els.find((el) => el.getBoundingClientRect().top > window.innerHeight + 200);
      if (!below) return null;
      const s = getComputedStyle(below);
      return { opacity: parseFloat(s.opacity), top: Math.round(below.getBoundingClientRect().top) };
    }""")
    check("[motion] below-fold ScrollReveal starts hidden (opacity 0) before scrolling", bool(reveal) and reveal["opacity"] < 0.05, str(reveal))
    page.evaluate("""() => {
      const els = [...document.querySelectorAll('[data-reveal]')];
      const below = els.find((el) => el.getBoundingClientRect().top > window.innerHeight + 200);
      if (below) { below.setAttribute('data-motion-target', '1'); below.scrollIntoView({ block: 'center' }); }
    }""")
    page.wait_for_timeout(1400)
    after = page.evaluate("""() => {
      const el = document.querySelector('[data-motion-target]');
      if (!el) return null;
      const s = getComputedStyle(el);
      const m = new DOMMatrixReadOnly(s.transform);
      return { opacity: parseFloat(s.opacity), scale: m.a, translateY: m.f };
    }""")
    check("[motion] scrolled-in section finishes its spring reveal at opacity 1, scale 1, offset 0", bool(after) and after["opacity"] > 0.95 and abs(after["scale"] - 1) < 0.02 and abs(after["translateY"]) < 1, str(after))

    # 3 · App: dock pill slides on a spring + primary CTA press spring
    page.evaluate("() => localStorage.clear()")
    user = make_user("mot")
    try:
        sign_in(page, user["token"])
        page.wait_for_timeout(800)
        page.locator("[data-testid='tab-natija']").first.click()
        page.wait_for_timeout(28)
        mid = page.evaluate("""() => { const p = document.querySelector(\"[data-testid='dock-active-pill']\"); if (!p) return null; const r = p.getBoundingClientRect(); return { x: r.left, w: r.width, parent: p.closest('button')?.getAttribute('data-testid') }; }""")
        page.wait_for_timeout(650)
        end = page.evaluate("""() => { const p = document.querySelector(\"[data-testid='dock-active-pill']\"); if (!p) return null; const r = p.getBoundingClientRect(); return { x: r.left, w: r.width, parent: p.closest('button')?.getAttribute('data-testid') }; }""")
        check("[motion] Floating Dock pill is mid-flight on a spring 28ms after tap (not an instant jump) and lands on the new tab", bool(mid) and bool(end) and end["parent"] == "tab-natija" and abs(end["x"] - mid["x"]) > 1.5, f"mid={mid} end={end}")
        page.locator("[data-testid='tab-bugun']").first.click()
        page.wait_for_timeout(650)
        start_btn = page.locator("[data-testid='primary-cta-start']").first
        sb = start_btn.bounding_box()
        page.mouse.move(sb["x"] + sb["width"] / 2, sb["y"] + sb["height"] / 2)
        page.mouse.down()
        page.wait_for_timeout(200)
        cta_scale = page.evaluate("() => { const m = new DOMMatrixReadOnly(getComputedStyle(document.querySelector(\"[data-testid='primary-cta-start']\")).transform); return m.a; }")
        page.mouse.move(4, 4)  # release away from the button so no click / navigation happens
        page.mouse.up()
        page.wait_for_timeout(700)
        cta_up = page.evaluate("() => { const m = new DOMMatrixReadOnly(getComputedStyle(document.querySelector(\"[data-testid='primary-cta-start']\")).transform); return m.a; }")
        check("[motion] Bugun primary CTA round button springs on press (scale < 0.95) and back to 1", cta_scale < 0.95 and abs(cta_up - 1) < 0.02, f"down={cta_scale:.3f} up={cta_up:.3f}")
        # hint/streak/XP spring elements exist in the header chrome
        has_bump = page.evaluate("""() => document.querySelectorAll('[data-testid=\"streak-bump\"],[data-testid=\"xp-bump\"],[data-testid=\"xp-counter\"],[data-testid=\"streak-counter\"]').length""")
        check("[motion] streak + XP counters are spring-animated (bump wrappers present)", has_bump >= 3, str(has_bump))
    finally:
        drop_user(user)
    ctx.close()

    # 4 · prefers-reduced-motion: transforms off, reveals immediate
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, reduced_motion="reduce")
    page = ctx.new_page()
    page.goto(BASE, wait_until="domcontentloaded")
    page.evaluate("() => localStorage.clear()")
    page.reload(wait_until="domcontentloaded")
    page.wait_for_selector("[data-testid='landing-start']", timeout=15000)
    page.wait_for_timeout(600)
    rm = page.evaluate("""() => {
      const s = getComputedStyle(document.querySelector(\"[data-testid='landing-start']\"));
      const els = [...document.querySelectorAll('[data-reveal]')];
      const below = els.find((el) => el.getBoundingClientRect().top > window.innerHeight + 200);
      return { td: s.transitionDuration, opacity: below ? parseFloat(getComputedStyle(below).opacity) : null };
    }""")
    check("[motion] reduced motion: CSS transitions collapse to ~0 and below-fold reveals are visible immediately", (rm["td"].startswith("1e-05s") or rm["td"].startswith("0.00001s")) and (rm["opacity"] is None or rm["opacity"] > 0.95), str(rm))
    ctx.close()


def phase_goals(browser):
    """v16.3 · #10927 daily goal 45/80/120 fixes Settings + Bugun plan (tier × track); #10947 Telegram toggle knob stays inside the pill + persists in D1."""
    ctx = browser.new_context(viewport={"width": 390, "height": 844})
    page = ctx.new_page()
    attach(page, "goals")
    user = make_user("goal")
    uid = user["uid"]
    tg_chat = f"tg{uid[-6:]}"
    now = int(time.time() * 1000)
    # mimic the reported account: placement says 120 (full) so the old snap-back bug would have reverted any change
    d1(f"UPDATE placements SET tier='full', stage=4, score=90, updated_at={now} WHERE user_id='{uid}';")
    d1(f"UPDATE users SET telegram_id='{tg_chat}', telegram_chat_id='{tg_chat}', telegram_notify=1 WHERE id='{uid}';")

    def tier_summary(el):
        return {k: el.get_attribute(k) for k in ("data-minutes", "data-xp", "data-steps", "data-track", "data-tier")}

    def ensure_acc(pg, acc_id):
        btn = pg.locator(f"[data-testid='settings-accordion-{acc_id}']").first
        btn.scroll_into_view_if_needed()
        if btn.get_attribute("aria-expanded") != "true":
            btn.click()
            pg.wait_for_timeout(650)

    def open_til(pg):
        open_settings(pg, mobile=True)
        ensure_acc(pg, "til")
        pg.wait_for_timeout(300)

    try:
        sign_in(page, user["token"])
        page.wait_for_timeout(900)
        s0 = page.locator("[data-testid='plan-summary']").first
        check("[goals] placement tier full → Bugun plan starts at 120 min / 140 XP / 8 steps", s0.get_attribute("data-minutes") == "120" and s0.get_attribute("data-xp") == "140" and s0.get_attribute("data-steps") == "8", str(tier_summary(s0)))

        # finish the 7 Hangul lessons on this device so the primary CTA points at the next plan step
        page.evaluate("""() => {
          const k = 'kiip-uz.p2.v1';
          const st = JSON.parse(localStorage.getItem(k) || '{}');
          st.hangul = { h1: true, h2: true, h3: true, h4: true, h5: true, h6: true, h7: true };
          localStorage.setItem(k, JSON.stringify(st));
        }""")
        page.reload(wait_until="domcontentloaded")
        page.wait_for_timeout(1500)

        # UZ labels in Settings → Til va o'qish
        open_til(page)
        tier_text = page.locator("[data-testid='settings-tier']").inner_text()
        check("[goals] UZ daily goal labels read 45 Asosiy / 80 Standart / 120 To‘liq daq. with no English Core/Standard/Full left", all(x in tier_text for x in ("45", "Asosiy", "80", "Standart", "120", "To‘liq")) and not re.search(r"Core|Standard|Full", tier_text), tier_text.replace("\n", " | ")[:120])
        check("[goals] initial selection is 120 (placement full) before tapping", page.locator("[data-testid='settings-tier-full']").get_attribute("aria-pressed") == "true")

        # Tap 45 → switches at once, persists in D1, survives reload
        page.locator("[data-testid='settings-tier-core']").first.scroll_into_view_if_needed()
        page.locator("[data-testid='settings-tier-core']").first.click()
        page.wait_for_timeout(700)
        pressed = page.locator("[data-testid='settings-tier-core']").get_attribute("aria-pressed")
        full_pressed = page.locator("[data-testid='settings-tier-full']").get_attribute("aria-pressed")
        note = page.locator("[data-testid='daily-goal-note']").inner_text()
        check("[goals] tapping 45 switches Settings from 120 to 45 (aria-pressed) and confirms in the status note", pressed == "true" and full_pressed == "false" and "45" in note and "Asosiy" in note, f"core={pressed} full={full_pressed} note={note[:70]}")
        page.wait_for_timeout(1200)
        row = d1(f"SELECT tier FROM placements WHERE user_id='{uid}';")[0]
        check("[goals] 45 persists in D1 placements.tier right away (/api/placement/goal)", row["tier"] == "core", str(row))
        page.reload(wait_until="domcontentloaded")
        page.wait_for_timeout(1800)
        open_til(page)
        check("[goals] after reload 45 is still selected — no snap-back to the old 120 placement", page.locator("[data-testid='settings-tier-core']").get_attribute("aria-pressed") == "true" and page.locator("[data-testid='settings-tier-full']").get_attribute("aria-pressed") == "false")

        # Bugun plan for 45m × Umumiy
        close_settings(page)
        page.wait_for_timeout(600)
        goto_tab(page, "bugun")
        page.wait_for_timeout(700)
        s45 = page.locator("[data-testid='plan-summary']").first
        check("[goals] Bugun plan for 45m: 4 steps, 45 min, 50 XP, Umumiy track", tier_summary(s45) == {"data-minutes": "45", "data-xp": "50", "data-steps": "4", "data-track": "general", "data-tier": "core"}, str(tier_summary(s45)))
        t_first = page.locator("[data-testid='step-time-takrorlash']").inner_text()
        t_last = page.locator("[data-testid='step-time-yozma']").inner_text()
        windows = page.evaluate("() => [...document.querySelectorAll('[data-testid^=\"step-time-\"]')].map((e) => e.textContent.trim())")
        check("[goals] 45m minute-by-minute windows: Takrorlash 0–10 → Yozma 35–45 (4 windows)", "0–10" in t_first and "35–45" in t_last and len(windows) == 4, " / ".join(windows))
        stext = page.locator("[data-testid='plan-summary']").inner_text()
        check("[goals] 45m plan chips: 45 daq. · 50 XP maqsad · 4 qadam · 0–45 daq.", all(x in stext for x in ("45", "50 XP", "4", "0–45")), stext.replace("\n", " ")[:100])
        xp_texts = page.evaluate("() => [...document.querySelectorAll('[data-testid^=\"step-xp-\"]')].map((e) => e.textContent)")
        xp_nums = [int(m.group(1)) for m in (re.search(r"\+(\d+)", t) for t in xp_texts) if m]
        check("[goals] 45m step XP targets sum to the 50 XP goal", len(xp_nums) == 4 and sum(xp_nums) == 50, str(xp_nums))
        cta_text = page.locator("[data-testid='primary-cta']").inner_text()
        check("[goals] primary CTA sub carries the next step (Takrorlash) with its window + XP target (0–10 daq · 50 XP)", "Takrorlash" in cta_text and "0–10" in cta_text and "50 XP" in cta_text, cta_text.replace("\n", " ")[:160])
        page.screenshot(path=os.path.join(OUT, "bugun-plan-45m-390.png"))

        # Track tailoring: KIIP 45m
        set_track(page, "kiip", mobile=True)
        page.wait_for_timeout(700)
        s45k = page.locator("[data-testid='plan-summary']").first
        yozma_text = page.locator("[data-testid='step-yozma']").inner_text()
        check("[goals] KIIP track tailors the 45m plan (data-track=kiip, step shows KIIP yozma 75 · og‘zaki 25)", s45k.get_attribute("data-track") == "kiip" and s45k.get_attribute("data-minutes") == "45" and "KIIP yozma 75" in yozma_text, yozma_text.replace("\n", " ")[:90])

        # 80 minutes on KIIP
        open_til(page)
        page.locator("[data-testid='settings-tier-standard']").first.scroll_into_view_if_needed()
        page.locator("[data-testid='settings-tier-standard']").first.click()
        page.wait_for_timeout(800)
        check("[goals] tapping 80 switches selection from 45 to 80", page.locator("[data-testid='settings-tier-standard']").get_attribute("aria-pressed") == "true" and page.locator("[data-testid='settings-tier-core']").get_attribute("aria-pressed") == "false")
        close_settings(page)
        page.wait_for_timeout(600)
        s80 = page.locator("[data-testid='plan-summary']").first
        t_video = page.locator("[data-testid='step-time-video']").inner_text()
        video_text = page.locator("[data-testid='step-video']").inner_text()
        check("[goals] Bugun plan for 80m: 6 steps, 80 min, 90 XP; KIIP video 60–80 with KIIP rasmiy dars meta", s80.get_attribute("data-minutes") == "80" and s80.get_attribute("data-xp") == "90" and s80.get_attribute("data-steps") == "6" and "60–80" in t_video and "KIIP 1 rasmiy dars" in video_text, f"{t_video} | {video_text.replace(chr(10), ' ')[:80]}")
        page.wait_for_timeout(600)
        row80 = d1(f"SELECT tier FROM placements WHERE user_id='{uid}';")[0]
        check("[goals] 80 persists in D1 placements.tier", row80["tier"] == "standard", str(row80))
        page.screenshot(path=os.path.join(OUT, "bugun-plan-80m-kiip-390.png"))

        # 120 minutes on KIIP
        open_til(page)
        page.locator("[data-testid='settings-tier-full']").first.scroll_into_view_if_needed()
        page.locator("[data-testid='settings-tier-full']").first.click()
        page.wait_for_timeout(800)
        close_settings(page)
        page.wait_for_timeout(600)
        s120 = page.locator("[data-testid='plan-summary']").first
        t_last120 = page.locator("[data-testid='step-time-xatolar']").inner_text()
        check("[goals] Bugun plan for 120m: 8 steps, 120 min, 140 XP; Xatolar 100–120; KIIP track kept", s120.get_attribute("data-minutes") == "120" and s120.get_attribute("data-xp") == "140" and s120.get_attribute("data-steps") == "8" and "100–120" in t_last120 and s120.get_attribute("data-track") == "kiip", str(tier_summary(s120)) + f" last={t_last120}")
        check("[goals] 120 persists in D1 placements.tier", d1(f"SELECT tier FROM placements WHERE user_id='{uid}';" )[0]["tier"] == "full")
        page.screenshot(path=os.path.join(OUT, "bugun-plan-120m-kiip-390.png"))

        # TOPIK track tailoring
        set_track(page, "topik", mobile=True)
        page.wait_for_timeout(700)
        topik_oqish = page.locator("[data-testid='step-oqish']").inner_text()
        check("[goals] TOPIK track tailors the same 120m plan (data-track=topik, step TOPIK 읽기 1 matn)", page.locator("[data-testid='plan-summary']").first.get_attribute("data-track") == "topik" and "TOPIK 읽기" in topik_oqish, topik_oqish.replace("\n", " ")[:90])

        # English labels: 45 Core min / 80 Standard min / 120 Full min
        open_til(page)
        page.locator("[data-testid='settings-uilang-en']").first.scroll_into_view_if_needed()
        page.locator("[data-testid='settings-uilang-en']").first.click()
        page.wait_for_timeout(700)
        tier_en = page.locator("[data-testid='settings-tier']").inner_text()
        check("[goals] EN daily goal labels: 45 Core / 80 Standard / 120 Full min", all(x in tier_en for x in ("Core", "Standard", "Full", "min")) and "Asosiy" not in tier_en and "Standart" not in tier_en, tier_en.replace("\n", " | ")[:110])
        close_settings(page)
        page.wait_for_timeout(600)
        en_sum = page.locator("[data-testid='plan-summary']").inner_text()
        check("[goals] EN Bugun plan summary reads min / steps", "min" in en_sum and "steps" in en_sum, en_sum.replace("\n", " ")[:90])

        # Back to UZ, then #10947 Telegram notify toggle geometry + D1 persistence
        open_til(page)
        page.locator("[data-testid='settings-uilang-uz']").first.scroll_into_view_if_needed()
        page.locator("[data-testid='settings-uilang-uz']").first.click()
        page.wait_for_timeout(600)
        ensure_acc(page, "telegram")
        page.wait_for_timeout(400)

        def geom(pg):
            return pg.evaluate("""() => {
              const t = document.querySelector("[data-testid='tg-notify-toggle']");
              const k = document.querySelector("[data-testid='tg-notify-knob']");
              if (!t || !k) return null;
              const tr = t.getBoundingClientRect(), kr = k.getBoundingClientRect();
              return { checked: t.getAttribute('aria-checked'), tw: tr.width, th: tr.height, kw: kr.width, kh: kr.height, leftGap: kr.left - tr.left, rightGap: tr.right - kr.right, topGap: kr.top - tr.top, bottomGap: tr.bottom - kr.bottom };
            }""")

        page.locator("[data-testid='tg-notify-toggle']").first.scroll_into_view_if_needed()
        page.wait_for_timeout(500)
        g_on = geom(page)
        check("[goals] #10947 toggle ON: knob (20×20) sits fully inside the 48×28 pill, docked right with a 4px gap (no overhang)", bool(g_on) and g_on["checked"] == "true" and abs(g_on["tw"] - 48) <= 1 and abs(g_on["th"] - 28) <= 1 and abs(g_on["kw"] - 20) <= 1 and 2.5 <= g_on["rightGap"] <= 6 and g_on["leftGap"] >= 20 and g_on["topGap"] >= 2.5 and g_on["bottomGap"] >= 2.5, f"L={g_on['leftGap']:.1f} R={g_on['rightGap']:.1f} T={g_on['topGap']:.1f} B={g_on['bottomGap']:.1f}" if g_on else "missing")
        page.locator("[data-testid='tg-notify-toggle']").first.click()
        page.wait_for_timeout(900)
        g_off = geom(page)
        check("[goals] #10947 toggle OFF: knob slides left inside the pill (left gap ~4px, aria-checked=false)", bool(g_off) and g_off["checked"] == "false" and g_off["leftGap"] >= 2.5 and g_off["leftGap"] <= 6 and g_off["rightGap"] >= 20 and g_off["topGap"] >= 2.5 and g_off["bottomGap"] >= 2.5, f"L={g_off['leftGap']:.1f} R={g_off['rightGap']:.1f}" if g_off else "missing")
        page.wait_for_timeout(900)
        n_off = d1(f"SELECT telegram_notify FROM users WHERE id='{uid}';" )[0]["telegram_notify"]
        check("[goals] #10947 OFF persists in D1 users.telegram_notify = 0", int(n_off) == 0, str(n_off))
        page.locator("[data-testid='tg-notify-toggle']").first.click()
        page.wait_for_timeout(900)
        g_on2 = geom(page)
        page.wait_for_timeout(900)
        n_on = d1(f"SELECT telegram_notify FROM users WHERE id='{uid}';" )[0]["telegram_notify"]
        check("[goals] #10947 ON persists in D1 users.telegram_notify = 1 and the knob is back inside on the right", bool(g_on2) and g_on2["checked"] == "true" and g_on2["rightGap"] >= 2.5 and g_on2["leftGap"] >= 20 and int(n_on) == 1, (f"L={g_on2['leftGap']:.1f} R={g_on2['rightGap']:.1f} d1={n_on}" if g_on2 else f"d1={n_on}"))
        page.screenshot(path=os.path.join(OUT, "settings-telegram-toggle-390.png"))
        page.reload(wait_until="domcontentloaded")
        page.wait_for_timeout(1600)
        open_settings(page, mobile=True)
        ensure_acc(page, "telegram")
        page.locator("[data-testid='tg-notify-toggle']").first.scroll_into_view_if_needed()
        page.wait_for_timeout(400)
        g_reload = geom(page)
        check("[goals] #10947 toggle state survives a reload (aria-checked=true, knob inside on the right)", bool(g_reload) and g_reload["checked"] == "true" and g_reload["leftGap"] >= 20 and g_reload["rightGap"] >= 2.5, str(g_reload))
        ctx.close()

        # ── desktop 1440 spot-check: goal switch + same toggle geometry ──
        ctx2 = browser.new_context(viewport={"width": 1440, "height": 900})
        p2 = ctx2.new_page()
        p2.goto(BASE, wait_until="domcontentloaded")
        p2.evaluate(f"localStorage.clear(); localStorage.setItem('kiip-uz.token.v1', {json.dumps(user['token'])});")
        p2.reload(wait_until="domcontentloaded")
        p2.wait_for_selector("[data-testid='primary-cta']", timeout=18000)
        p2.wait_for_timeout(1200)
        open_settings(p2, mobile=False)
        ensure_acc(p2, "til")
        p2.locator("[data-testid='settings-tier-standard']").first.click()
        p2.wait_for_timeout(800)
        check("[goals] desktop 1440: tapping 80 switches selection to 80", p2.locator("[data-testid='settings-tier-standard']").get_attribute("aria-pressed") == "true" and p2.locator("[data-testid='settings-tier-full']").get_attribute("aria-pressed") == "false")
        ensure_acc(p2, "telegram")
        p2.wait_for_timeout(400)
        p2.locator("[data-testid='tg-notify-toggle']").first.scroll_into_view_if_needed()
        p2.wait_for_timeout(400)
        gd = geom(p2)
        check("[goals] desktop 1440: #10947 toggle knob sits inside the pill on both sides (no overhang)", bool(gd) and gd["checked"] == "true" and gd["leftGap"] >= 20 and gd["rightGap"] >= 2.5 and gd["topGap"] >= 2.5 and gd["bottomGap"] >= 2.5, str(gd))
        p2.locator("[data-testid='settings'] header button").first.click()
        p2.wait_for_timeout(600)
        goto_tab(p2, "bugun")
        p2.wait_for_timeout(700)
        sd = p2.locator("[data-testid='plan-summary']").first
        check("[goals] desktop 1440: Bugun plan updates to 80 min / 90 XP / 6 steps after the Settings switch", sd.get_attribute("data-minutes") == "80" and sd.get_attribute("data-xp") == "90" and sd.get_attribute("data-steps") == "6" and overflow(p2) == 0, str(tier_summary(sd)))
        ctx2.close()
    finally:
        drop_user(user)


PHASES = {"api": phase_api, "prod": phase_prod, "desktop": phase_desktop, "mobile": phase_mobile, "landing": phase_landing, "motion": phase_motion, "goals": phase_goals}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--phase", default="all", choices=list(PHASES) + ["all"])
    args = ap.parse_args()
    phases = list(PHASES) if args.phase == "all" else [args.phase]
    purge_qa()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
        for name in phases:
            print(f"\n── {name}")
            try:
                PHASES[name](browser)
            except Exception as e:
                import traceback

                traceback.print_exc()
                check(f"{name} phase ran to the end", False, str(e)[:200])
        browser.close()

    purge_qa()
    real = [e for e in errors if "favicon" not in e and "ERR_BLOCKED" not in e and "net::ERR" not in e]
    check("zero console and page errors", len(real) == 0, "; ".join(real[:4]))
    passed = sum(1 for _, ok in checks if ok)
    print(f"\n{passed}/{len(checks)} live checks passed")
    with open(os.path.join(OUT, "report.json"), "w") as fh:
        json.dump({"checks": [{"name": n, "ok": o} for n, o in checks], "errors": real}, fh, ensure_ascii=False, indent=1)
    sys.exit(0 if passed == len(checks) else 1)


if __name__ == "__main__":
    main()
