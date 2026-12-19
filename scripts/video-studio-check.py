#!/usr/bin/env python3
"""Video Studio iframe flow check at 390×844.

Verifies that the YouTube iframe stays in normal document flow inside the lesson:
  - the player box is `relative w-full aspect-video rounded-2xl overflow-hidden bg-black`, 16:9,
    with no `fixed` / `sticky` / `transform` on the wrapper or any ancestor up to the scroller;
  - no empty placeholder box (`studio-player-slot`) is left behind;
  - scrolling top → middle → bottom moves the player box with the content and it never overlaps
    `Asosiy nuqtalar`, `Kartochkalar` or `Videodan keyin test`;
  - leaving the lesson docks the same iframe (same DOM node) and expanding restores it in flow.

Usage:
  python3 scripts/video-studio-check.py --url http://localhost:4173 --local
  python3 scripts/video-studio-check.py --url https://iqra.useclasspilot.com --token <token>
"""
import argparse
import io
import json
import os
import re
import struct
import sys
import time
import wave

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHROME = os.environ.get("CHROME_BIN", "/workspace/tools/bin/chrome-headless-shell")
OUT = os.path.join(ROOT, "screenshots", "v16")
os.makedirs(OUT, exist_ok=True)

checks = []

INIT_JS = r"""
(() => {
  window.__mediaHandlerCalls = {};
  window.__audios = [];
  try {
    const OrigAudio = window.Audio;
    function TrackedAudio(...args) {
      const a = new OrigAudio(...args);
      window.__audios.push(a);
      return a;
    }
    TrackedAudio.prototype = OrigAudio.prototype;
    window.Audio = TrackedAudio;
  } catch (e) {}
  try {
    const ms = navigator.mediaSession;
    if (ms && typeof ms.setActionHandler === 'function') {
      const orig = ms.setActionHandler.bind(ms);
      ms.setActionHandler = function (action, handler) {
        window.__mediaHandlerCalls[action] = Boolean(handler);
        try { return orig(action, handler); } catch (e) { return undefined; }
      };
    }
  } catch (e) {}
  try {
    if (!('audioSession' in navigator)) {
      Object.defineProperty(navigator, 'audioSession', { value: { type: 'none' }, configurable: true });
    }
  } catch (e) {}
})();
"""


def make_wav(seconds=10, rate=8000):
    """Small silent PCM WAV used only in --local mode to stand in for /api/tts."""
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(1)
        w.setframerate(rate)
        w.writeframes(b"\x80" * rate * seconds)
    return buf.getvalue()


def media_state(page):
    return page.evaluate(
        """() => {
          const ms = navigator.mediaSession;
          const m = ms && ms.metadata;
          return {
            metadata: m ? {
              title: m.title,
              artist: m.artist,
              album: m.album,
              artwork: (m.artwork || []).map((a) => a.src),
            } : null,
            playbackState: ms ? ms.playbackState : null,
            handlerCalls: window.__mediaHandlerCalls || {},
            audioSessionType: navigator.audioSession ? navigator.audioSession.type : null,
          };
        }"""
    )


def audio_state(page):
    return page.evaluate(
        """() => {
          const list = window.__audios || [];
          const a = [...list].reverse().find((x) => (x.src || '').includes('/api/tts')) || list[list.length - 1];
          return a ? { src: a.src, paused: a.paused, currentTime: a.currentTime, readyState: a.readyState, duration: a.duration, ended: a.ended } : null;
        }"""
    )


def check(name, ok, detail=""):
    checks.append((name, bool(ok)))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""))
    return bool(ok)


def seed_state(page, lang="uz", stage=3):
    page.evaluate(
        """({ lang, stage }) => {
          const k = 'kiip-uz.p2.v1';
          let s = {};
          try { s = JSON.parse(localStorage.getItem(k) || '{}') } catch (e) {}
          s.version = 1;
          s.uiLang = lang;
          s.track = s.track || 'general';
          s.stage = stage;
          localStorage.setItem(k, JSON.stringify(s));
        }""",
        {"lang": lang, "stage": stage},
    )


def rects(page):
    return page.evaluate(
        """() => {
          const scroller = document.querySelector("[data-testid='video-studio']");
          const card = document.querySelector("[data-testid='studio-player-card']");
          const frame = card ? card.querySelector('iframe') : null;
          const labels = ['ASOSIY NUQTALAR', 'KARTOCHKALAR', 'VIDEODAN KEYIN TEST'];
          const sections = {};
          for (const label of labels) {
            const span = Array.from(scroller ? scroller.querySelectorAll('span') : [])
              .find((el) => (el.textContent || '').trim().toUpperCase() === label);
            if (span) {
              const el = span.parentElement || span;
              const r = el.getBoundingClientRect();
              sections[label] = { top: r.top, bottom: r.bottom, height: r.height };
            }
          }
          const cr = card ? card.getBoundingClientRect() : null;
          const fr = frame ? frame.getBoundingClientRect() : null;
          const style = card ? getComputedStyle(card) : null;
          return {
            scrollTop: scroller ? scroller.scrollTop : -1,
            scrollHeight: scroller ? scroller.scrollHeight : -1,
            clientHeight: scroller ? scroller.clientHeight : -1,
            card: cr ? { top: cr.top, bottom: cr.bottom, left: cr.left, right: cr.right, width: cr.width, height: cr.height } : null,
            frame: fr ? { top: fr.top, bottom: fr.bottom, left: fr.left, right: fr.right, width: fr.width, height: fr.height } : null,
            style: style ? {
              position: style.position,
              transform: style.transform,
              borderRadius: style.borderRadius,
              overflow: style.overflow,
              backgroundColor: style.backgroundColor,
              aspectRatio: style.aspectRatio,
            } : null,
            sections,
            cardCount: document.querySelectorAll("[data-testid='studio-player-card']").length,
            slotCount: document.querySelectorAll("[data-testid='studio-player-slot']").length,
            iframeCount: frame ? 1 : 0,
          };
        }"""
    )


def ancestor_check(page):
    return page.evaluate(
        """() => {
          const scroller = document.querySelector("[data-testid='video-studio']");
          const card = document.querySelector("[data-testid='studio-player-card']");
          const bad = [];
          let el = card ? card.parentElement : null;
          while (el && el !== scroller) {
            const st = getComputedStyle(el);
            if (['fixed', 'sticky'].includes(st.position) || st.transform !== 'none') {
              bad.push({ tag: el.tagName, cls: el.className, position: st.position, transform: st.transform });
            }
            el = el.parentElement;
          }
          const sr = scroller ? getComputedStyle(scroller) : null;
          return { bad, scrollerOverflowY: sr ? sr.overflowY : null, scrollerPosition: sr ? sr.position : null };
        }"""
    )


def scroll_to(page, top):
    page.evaluate(
        """(top) => {
          const scroller = document.querySelector("[data-testid='video-studio']");
          scroller.scrollTop = top;
        }""",
        top,
    )
    page.wait_for_timeout(350)


def verify_flow(page, label):
    r = rects(page)
    scroller = page.evaluate(
        """() => {
          const s = document.querySelector("[data-testid='video-studio']");
          return { scrollTop: s.scrollTop, scrollHeight: s.scrollHeight, clientHeight: s.clientHeight };
        }"""
    )
    st = scroller["scrollTop"]
    card = r["card"]
    sections = r["sections"]
    check(f"[{label}] player card exists in normal flow", r["cardCount"] == 1 and card is not None, str(card))
    check(f"[{label}] no empty studio-player-slot placeholder", r["slotCount"] == 0)
    check(f"[{label}] iframe fills the 16:9 box", r["iframeCount"] == 1 and r["frame"] is not None
          and abs(r["frame"]["width"] - card["width"]) < 1 and abs(r["frame"]["height"] - card["height"]) < 1,
          str(r["frame"]))
    check(f"[{label}] box is 16:9", abs(card["width"] / card["height"] - 16 / 9) < 0.02,
          f"{card['width']:.1f}×{card['height']:.1f}")
    check(f"[{label}] wrapper is relative, rounded-2xl, clipped, black, no transform",
          r["style"]["position"] == "relative" and r["style"]["transform"] == "none"
          and r["style"]["borderRadius"] == "16px" and r["style"]["overflow"] == "hidden"
          and r["style"]["backgroundColor"] == "rgb(0, 0, 0)", str(r["style"]))

    # Document-relative positions (content coordinates independent of scroll).
    def doc(top_or_bottom):
        return round(top_or_bottom + st, 2)

    card_top_doc = doc(card["top"])
    card_bottom_doc = doc(card["bottom"])
    check(f"[{label}] sections present", all(k in sections for k in ("ASOSIY NUQTALAR", "KARTOCHKALAR", "VIDEODAN KEYIN TEST")),
          str(list(sections.keys())))
    for key in ("ASOSIY NUQTALAR", "KARTOCHKALAR", "VIDEODAN KEYIN TEST"):
        if key in sections:
            sec_top_doc = doc(sections[key]["top"])
            check(f"[{label}] video never covers {key}", card_bottom_doc <= sec_top_doc + 0.5,
                  f"video bottom {card_bottom_doc} ≤ {key} top {sec_top_doc}")
            # Viewport rects must not intersect either.
            overlap = not (card["bottom"] <= sections[key]["top"] or card["top"] >= sections[key]["bottom"])
            check(f"[{label}] viewport boxes don't overlap {key}", not overlap,
                  f"video {card['top']:.1f}-{card['bottom']:.1f} vs {key} {sections[key]['top']:.1f}-{sections[key]['bottom']:.1f}")
    return {"scrollTop": st, "card": card, "card_top_doc": card_top_doc, "card_bottom_doc": card_bottom_doc, "sections": sections}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default="http://localhost:4173")
    ap.add_argument("--token", default="")
    ap.add_argument("--local", action="store_true")
    ap.add_argument("--shot", default="")
    args = ap.parse_args()
    base = args.url.rstrip("/") + "/"

    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=CHROME, headless=True)
        ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=1)
        ctx.add_init_script(INIT_JS)
        page = ctx.new_page()
        if args.local:
            wav = make_wav()
            page.route("**/api/tts*", lambda route: route.fulfill(status=200, content_type="audio/wav", body=wav))
        console_errors = []
        page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: console_errors.append(f"pageerror: {e}"))

        page.goto(base, wait_until="domcontentloaded")
        page.wait_for_timeout(600)
        if args.token:
            page.evaluate("t => localStorage.setItem('kiip-uz.token.v1', t)", args.token)
            page.evaluate("() => localStorage.removeItem('kiip-uz.p2.v1')")
        seed_state(page)
        page.reload(wait_until="domcontentloaded")
        page.wait_for_timeout(2400 if args.token else 1400)

        # Some runs land on the landing/auth screen if the token was invalid.
        if page.locator("[data-testid='tab-mashq']").count() == 0:
            check("signed-in app shell is visible", False, page.evaluate("() => document.body.innerText.slice(0, 160)"))
            browser.close()
            sys.exit(1)

        # Navigate: Mashq → Materiallar → Video Studio → first 0% lesson.
        page.locator("[data-testid='tab-mashq']").first.click()
        page.wait_for_timeout(800)
        page.get_by_text(re.compile("Video va audio darslar|Video & audio lessons|Material", re.I)).first.click()
        page.wait_for_timeout(1100)
        page.locator("[data-testid='open-studio']").first.click()
        page.wait_for_timeout(1100)
        check("Video Studio list opens", page.locator("[data-testid='video-studio']").count() == 1)
        if page.locator("[data-testid='studio-starter']").count():
            page.locator("[data-testid='studio-starter']").first.click()
            page.wait_for_timeout(500)
        page.locator("[data-testid='studio-video-s1']").first.click()
        page.wait_for_timeout(3200)

        check("lesson opens with the in-flow player card", page.locator("[data-testid='studio-player-card']").count() == 1)
        anc = ancestor_check(page)
        check("no fixed/sticky/transform ancestor between card and scroller", len(anc["bad"]) == 0, str(anc["bad"]))
        check("scroller is the scroll container", anc["scrollerOverflowY"] == "auto", str(anc))

        # Mark the iframe DOM node to prove it is never detached/recreated across dock and expand.
        page.evaluate("() => { window.__studioIframe = document.querySelector(\"[data-testid='studio-player-card'] iframe\"); }")

        top = verify_flow(page, "top")

        # ── Screen-Off Audio button: clean, right below the player, legal TTS briefing ──
        so = page.evaluate(
            """() => {
              const card = document.querySelector("[data-testid='studio-player-card']").getBoundingClientRect();
              const box = document.querySelector("[data-testid='video-screenoff']");
              const btn = document.querySelector("[data-testid='video-screenoff-btn']");
              const br = btn ? btn.getBoundingClientRect() : null;
              const scroller = document.querySelector("[data-testid='video-studio']");
              return {
                exists: Boolean(btn) && btn.offsetParent !== null,
                text: btn ? btn.innerText.trim() : '',
                btn: br ? { top: br.top, bottom: br.bottom, left: br.left, right: br.right, width: br.width, height: br.height } : null,
                card: { bottom: card.bottom, left: card.left, right: card.right },
                overflowX: scroller ? scroller.scrollWidth - scroller.clientWidth : -1,
              };
            }"""
        )
        check("Screen-Off Audio button renders right below the player", so["exists"], str(so)[:120])
        check("button reads 🎧 Fon rejimida tinglash / Listen with Screen Off",
              "Fon rejimida tinglash" in so["text"] or "Listen with Screen Off" in so["text"], so["text"])
        check("button sits below the video box (no overlap) and within the column",
              so["btn"] is not None and so["btn"]["top"] >= so["card"]["bottom"] - 0.5
              and abs(so["btn"]["left"] - so["card"]["left"]) < 1.5
              and abs(so["btn"]["right"] - so["card"]["right"]) < 1.5 and so["overflowX"] <= 0,
              f"btn top {so['btn']['top']:.1f} vs card bottom {so['card']['bottom']:.1f}, overflowX {so['overflowX']}")
        so_points = page.evaluate(
            """() => {
              const scroller = document.querySelector("[data-testid='video-studio']");
              const span = Array.from(scroller.querySelectorAll('span')).find((el) => (el.textContent || '').trim().toUpperCase() === 'ASOSIY NUQTALAR');
              const sec = span ? (span.parentElement || span).getBoundingClientRect() : null;
              const btn = document.querySelector("[data-testid='video-screenoff-btn']").getBoundingClientRect();
              return sec ? { btnBottom: btn.bottom, secTop: sec.top, scrollTop: scroller.scrollTop } : null;
            }"""
        )
        check("Screen-Off Audio button never overlaps Asosiy nuqtalar",
              so_points is not None and so_points["btnBottom"] <= so_points["secTop"] + 0.5,
              str(so_points))

        if args.shot:
            os.makedirs(os.path.dirname(os.path.abspath(args.shot)), exist_ok=True)
            page.screenshot(path=args.shot)
        local_shot = os.path.join(OUT, "video-studio-fixed-390.png")
        page.screenshot(path=local_shot)

        # ── Tapping the button plays the legal <audio> briefing + lock-screen metadata ──
        page.locator("[data-testid='video-screenoff-btn']").click()
        try:
            page.wait_for_function(
                """() => {
                  const list = window.__audios || [];
                  const a = [...list].reverse().find((x) => (x.src || '').includes('/api/tts'));
                  const m = navigator.mediaSession && navigator.mediaSession.metadata;
                  return Boolean(a && !a.paused && a.readyState >= 2 && m && m.artist === 'Iqra');
                }""",
                timeout=15000,
            )
        except Exception:
            pass
        audio = audio_state(page)
        media = media_state(page)
        check("Screen-Off Audio starts real HTML5 <audio> playback via /api/tts",
              audio is not None and not audio["paused"] and audio["readyState"] >= 2 and "/api/tts" in audio["src"]
              and ("lang=uz" in audio["src"] or "lang=ko" in audio["src"] or "lang=en" in audio["src"]), str(audio))
        md = media["metadata"] or {}
        check("lock-screen metadata: title / artist 'Iqra' / album / icon artwork",
              md.get("title") == "1-dars · Koreya bilan tanishuv" and md.get("artist") == "Iqra"
              and "Video Studio" in (md.get("album") or "")
              and any(str(src).endswith("/icons/icon-512.png") for src in (md.get("artwork") or [])), str(md))
        check("iOS playback audio session enabled", media["audioSessionType"] == "playback", str(media["audioSessionType"]))
        calls = media["handlerCalls"] or {}
        check("Media Session handlers registered: play, pause, seekbackward, seekforward, previoustrack, nexttrack",
              all(calls.get(k) for k in ("play", "pause", "seekbackward", "seekforward", "previoustrack", "nexttrack")), str(calls))
        check("Media Session playbackState is playing", media["playbackState"] == "playing", str(media["playbackState"]))
        so_ui = page.evaluate(
            """() => {
              const p = document.querySelector("[data-testid='video-screenoff-player']");
              const b = document.querySelector("[data-testid='video-screenoff-btn']");
              return p ? { playing: p.getAttribute('data-playing'), btn: b.getAttribute('data-playing'), line: document.querySelector("[data-testid='video-screenoff-line']").innerText } : null;
            }"""
        )
        check("Screen-Off Audio panel shows playing state and the briefing line",
              so_ui is not None and so_ui["playing"] == "true" and so_ui["btn"] == "true"
              and "Koreya bilan tanishuv" in (so_ui["line"] or ""), str(so_ui))
        page.screenshot(path=os.path.join(OUT, "video-studio-screenoff-active-390.png"))

        # Pause / resume through the in-app transport (same handlers as lock screen).
        page.locator("[data-testid='video-screenoff-toggle']").click()
        page.wait_for_timeout(400)
        paused_audio = audio_state(page)
        paused_media = media_state(page)
        check("pause stops the <audio> element and marks Media Session paused",
              paused_audio is not None and paused_audio["paused"] and paused_media["playbackState"] == "paused",
              f"paused={paused_audio and paused_audio['paused']} state={paused_media['playbackState']}")
        page.locator("[data-testid='video-screenoff-toggle']").click()
        page.wait_for_timeout(500)
        resumed_audio = audio_state(page)
        check("resume continues the same <audio> element",
              resumed_audio is not None and not resumed_audio["paused"] and resumed_audio["src"] == paused_audio["src"], str(resumed_audio))
        before_src = resumed_audio["src"]
        page.locator("[data-testid='video-screenoff-next']").click()
        page.wait_for_timeout(700)
        next_audio = audio_state(page)
        check("next line plays the next TTS segment",
              next_audio is not None and not next_audio["paused"] and next_audio["src"] != before_src,
              str(next_audio))
        # Advance to the flashcard Korean phrase (after title + key points): it must be spoken with lang=ko.
        ko_audio = None
        for _ in range(6):
            page.locator("[data-testid='video-screenoff-next']").click()
            page.wait_for_timeout(600)
            cand = audio_state(page)
            if cand and "lang=ko" in (cand["src"] or ""):
                ko_audio = cand
                break
        check("a flashcard Korean phrase plays through TTS lang=ko",
              ko_audio is not None and not ko_audio["paused"], str(ko_audio))
        md_next = media_state(page)["metadata"] or {}
        check("lockscreen metadata stays on the lesson across segments",
              md_next.get("artist") == "Iqra" and md_next.get("title") == md.get("title"), str(md_next))
        # Close the screen-off briefing so it doesn't keep playing during the dock checks.
        page.locator("[data-testid='video-screenoff-close']").click()
        page.wait_for_timeout(400)
        check("closing the briefing clears the player",
              page.locator("[data-testid='video-screenoff-player']").count() == 0 and audio_state(page)["paused"] is True)

        # ── Deep AI Study Pack (live Gemini + D1 cache) ──
        if not args.local:
            before_cards = page.evaluate("() => ({ total: Number(document.querySelector(\"[data-testid='studio-cards']\").dataset.total), ai: Number(document.querySelector(\"[data-testid='studio-cards']\").dataset.aiCount) })")
            before_quiz = page.evaluate("() => ({ total: Number(document.querySelector(\"[data-testid='studio-quiz']\").dataset.total), ai: Number(document.querySelector(\"[data-testid='studio-quiz']\").dataset.aiCount) })")
            check("before AI Summary: static deck only (3 cards, 2 quiz)",
                  before_cards["total"] == 3 and before_quiz["total"] == 2, f"{before_cards} {before_quiz}")
            t0 = time.time()
            page.locator("[data-testid='studio-ai']").click()
            try:
                page.wait_for_selector("[data-testid='studio-ai-pack']", timeout=100000)
            except Exception:
                pass
            first_elapsed = time.time() - t0
            has_pack = page.locator("[data-testid='studio-ai-pack']").count() == 1
            check("AI Xulosa builds a Deep AI Study Pack from the live API", has_pack, f"{first_elapsed:.1f}s")
            if has_pack:
                pack = page.evaluate(
                    """() => {
                      const q = (sel) => document.querySelector(sel);
                      const cardsEl = q("[data-testid='studio-cards']");
                      const quizEl = q("[data-testid='studio-quiz']");
                      return {
                        title: (q("[data-testid='studio-ai-title']") || {}).innerText || '',
                        overview: (q("[data-testid='studio-ai-overview']") || {}).innerText || '',
                        grammar: document.querySelectorAll("[data-testid^='studio-ai-grammar-']").length,
                        rules: document.querySelectorAll("[data-testid='studio-ai-rules'] li").length,
                        culture: document.querySelectorAll("[data-testid='studio-ai-culture'] li").length,
                        subtitles: document.querySelectorAll("[data-testid^='studio-ai-subtitle-']").length,
                        cardsTotal: Number(cardsEl.dataset.total),
                        cardsAi: Number(cardsEl.dataset.aiCount),
                        quizTotal: Number(quizEl.dataset.total),
                        quizAi: Number(quizEl.dataset.aiCount),
                        packText: q("[data-testid='studio-ai-pack']").innerText,
                        overflowX: q("[data-testid='video-studio']").scrollWidth - q("[data-testid='video-studio']").clientWidth,
                      };
                    }"""
                )
                check("rich notes: overview + 3+ grammar patterns with examples + rules + culture tips + 5+ subtitles",
                      len(pack["overview"]) >= 80 and pack["grammar"] >= 3 and pack["rules"] >= 3
                      and pack["culture"] >= 2 and pack["subtitles"] >= 5, json.dumps({k: (pack[k][:50] if isinstance(pack[k], str) else pack[k]) for k in ('overview','grammar','rules','culture','subtitles')}, ensure_ascii=False))
                check("flashcards expand in the Video Studio deck (>= 8 total, >= 6 AI-generated)",
                      pack["cardsTotal"] >= 8 and pack["cardsAi"] >= 6, f"total {pack['cardsTotal']}, AI +{pack['cardsAi']}")
                check("mini-quiz expands inside Videodan keyin test (>= 5 new AI questions with 4 options)",
                      pack["quizTotal"] >= 7 and pack["quizAi"] >= 5, f"total {pack['quizTotal']}, AI +{pack['quizAi']}")
                check("AI Study Pack fits 390px with no horizontal overflow", pack["overflowX"] <= 0, str(pack["overflowX"]))

                # Walk the deck to an AI flashcard and answer an AI quiz question.
                for _ in range(3):
                    page.locator("[data-testid='studio-card-next']").first.click()
                    page.wait_for_timeout(250)
                first_ai_card = page.locator("[data-testid='studio-card']").first.get_attribute("data-ai")
                check("AI flashcards are appended cleanly into the deck (4th card is AI)", first_ai_card == "true", str(first_ai_card))
                ai_q_index = 2
                opt = page.locator(f"[data-testid='studio-opt-{ai_q_index}-0']").first
                if opt.count():
                    opt.click()
                    page.wait_for_timeout(300)
                explain = page.locator(f"[data-testid='studio-opt-explain-{ai_q_index}']").first.inner_text() if page.locator(f"[data-testid='studio-opt-explain-{ai_q_index}']").count() else ""
                check("an AI mini-quiz question is playable and shows its explanation", len(explain.strip()) >= 8, explain[:80])
                page.evaluate("() => document.querySelector(\"[data-testid='studio-ai-pack']\").scrollIntoView({block:'start'})")
                page.wait_for_timeout(300)
                page.screenshot(path=os.path.join(OUT, "video-studio-ai-pack-390.png"))
                page.evaluate("() => document.querySelector(\"[data-testid='video-studio']\").scrollTo({top:0})")
                page.wait_for_timeout(300)

                # Repeat click must be served from the D1 cache, instant and free.
                t1 = time.time()
                page.locator("[data-testid='studio-ai']").click()
                try:
                    page.wait_for_function(
                        """() => { const p = document.querySelector("[data-testid='studio-ai-pack']");
                                   return Boolean(p) && /kesh|cached/i.test(p.innerText); }""",
                        timeout=15000,
                    )
                except Exception:
                    pass
                cached_elapsed = time.time() - t1
                cached_chip = page.evaluate("() => /kesh|cached/i.test(document.querySelector(\"[data-testid='studio-ai-pack']\").innerText)")
                check("repeat AI Xulosa tap is served from cache instantly", cached_chip is True and cached_elapsed < 5.0, f"{cached_elapsed:.2f}s")
                check("cached response keeps the expanded deck (>= 8 cards, >= 5 AI quiz)", page.evaluate(
                    "() => Number(document.querySelector(\"[data-testid='studio-cards']\").dataset.aiCount) >= 6 && Number(document.querySelector(\"[data-testid='studio-quiz']\").dataset.aiCount) >= 5"
                ))

        # Middle and bottom scroll positions.
        scroll_to(page, 0)
        dims = page.evaluate("""() => { const s = document.querySelector("[data-testid='video-studio']");
            return { scrollHeight: s.scrollHeight, clientHeight: s.clientHeight } }""")
        max_scroll = max(0, dims["scrollHeight"] - dims["clientHeight"])
        check("lesson content is taller than the viewport (scrollable)", max_scroll > 200, f"max {max_scroll}")
        scroll_to(page, round(max_scroll * 0.5))
        mid = verify_flow(page, "middle")
        check("middle scroll: card top moved up by exactly scrollTop (in-flow, not fixed)",
              abs((mid["card"]["top"] - top["card"]["top"]) + mid["scrollTop"]) < 1.5,
              f"delta {mid['card']['top'] - top['card']['top']:.1f} vs scrollTop {mid['scrollTop']}")
        check("middle scroll: card stays in its slot in content coordinates",
              abs(mid["card_top_doc"] - top["card_top_doc"]) < 1.5 and abs(mid["card_bottom_doc"] - top["card_bottom_doc"]) < 1.5,
              f"{top['card_top_doc']} → {mid['card_top_doc']}")
        page.screenshot(path=os.path.join(OUT, "video-studio-fixed-390-middle.png"))

        scroll_to(page, max_scroll)
        bot = verify_flow(page, "bottom")
        check("bottom scroll: card top moved up by exactly scrollTop (in-flow, not fixed)",
              abs((bot["card"]["top"] - top["card"]["top"]) + bot["scrollTop"]) < 1.5,
              f"delta {bot['card']['top'] - top['card']['top']:.1f} vs scrollTop {bot['scrollTop']}")
        check("bottom scroll: card stays in its slot in content coordinates",
              abs(bot["card_top_doc"] - top["card_top_doc"]) < 1.5 and abs(bot["card_bottom_doc"] - top["card_bottom_doc"]) < 1.5,
              f"{top['card_top_doc']} → {bot['card_top_doc']}")
        check("bottom scroll: card is scrolled away above the viewport, not covering content",
              bot["card"]["bottom"] <= 1, f"video bottom {bot['card']['bottom']:.1f}")
        page.screenshot(path=os.path.join(OUT, "video-studio-fixed-390-bottom.png"))

        # Dock and expand: the same iframe element must survive (no reload / reparent).
        scroll_to(page, 0)
        page.locator("[data-testid='studio-back']").first.click()
        page.wait_for_timeout(800)
        check("back from lesson shows the list + docked mini bar",
              page.locator("[data-testid='studio-mini-player']").count() == 1)
        same_after_back = page.evaluate(
            "() => { const f = document.querySelector(\"[data-testid='studio-player-docked'] iframe\"); return Boolean(f) && f === window.__studioIframe; }"
        )
        check("back from lesson keeps the same iframe DOM node (no reload)", same_after_back)
        check("docked wrapper is hidden off-flow (1px), not fixed over content", page.evaluate(
            """() => { const d = document.querySelector("[data-testid='studio-player-docked']");
                       const r = d.getBoundingClientRect(); return r.width <= 1.5 && r.height <= 1.5; }"""
        ))
        page.locator("[data-testid='studio-mini-expand']").first.click()
        page.wait_for_timeout(1000)
        check("expanding returns to the lesson in-flow card",
              page.locator("[data-testid='video-studio']").count() == 1 and page.locator("[data-testid='studio-player-card']").count() == 1)
        same_after_expand = page.evaluate(
            "() => { const f = document.querySelector(\"[data-testid='studio-player-card'] iframe\"); return Boolean(f) && f === window.__studioIframe; }"
        )
        check("expanding restores the same iframe DOM node (no reload)", same_after_expand)
        top2 = verify_flow(page, "re-expanded")
        check("re-expanded card is back in its exact slot", abs(top2["card_top_doc"] - top["card_top_doc"]) < 1.5)

        # Leave the studio screen entirely: dock bar stays on other tabs, hidden screen keeps the iframe.
        page.locator("[data-testid='studio-back']").first.click()
        page.wait_for_timeout(600)
        page.locator("[data-testid='studio-back']").first.click()
        page.wait_for_timeout(900)
        check("leaving the studio closes the overlay and keeps the dock bar",
              page.locator("[data-testid='video-studio']").count() == 0
              and page.locator("[data-testid='video-studio-hidden']").count() == 1
              and page.locator("[data-testid='studio-mini-player']").count() == 1)
        same_after_leave = page.evaluate(
            "() => { const f = document.querySelector(\"[data-testid='video-studio-hidden'] iframe\"); return Boolean(f) && f === window.__studioIframe; }"
        )
        check("leaving the studio keeps the same iframe DOM node playing in the background", same_after_leave)

        # ── Audio Studio + persistent mini-player lock-screen contract ──
        # Close the Materiallar sheet that opened the studio, then open Mashq → Ovozli dars.
        if page.locator("[aria-label='Back'], [aria-label='Orqaga']").count():
            page.locator("[aria-label='Back'], [aria-label='Orqaga']").first.click()
            page.wait_for_timeout(700)
        page.locator("[data-testid='tab-mashq']").first.click()
        page.wait_for_timeout(800)
        page.get_by_text(re.compile("Ovozli dars|Audio lesson|TOPIK Audio|KIIP Audio")).first.click()
        page.wait_for_timeout(900)
        if page.locator("[data-testid='audio-studio']").count():
            check("Audio Studio opens from Mashq", True)
            if page.locator("[data-testid='audio-cat-hangul']").count():
                page.locator("[data-testid='audio-cat-hangul']").first.click()
                page.wait_for_timeout(400)
            page.locator("[data-testid='audio-lesson-a-h1']").first.click()
            page.wait_for_timeout(400)
            try:
                page.wait_for_function(
                    """() => { const list = window.__audios || [];
                               const a = [...list].reverse().find((x) => (x.src || '').includes('/api/tts'));
                               return Boolean(a && !a.paused && a.readyState >= 2); }""",
                    timeout=15000,
                )
            except Exception:
                pass
            page.wait_for_timeout(500)
            amedia = media_state(page)
            amd = amedia["metadata"] or {}
            aaudio = audio_state(page)
            check("Audio Studio plays a real HTML5 <audio> element via /api/tts",
                  aaudio is not None and not aaudio["paused"] and "/api/tts" in aaudio["src"], str(aaudio))
            check("Audio Studio plays through HTML5 audio with artist 'Iqra' metadata + icon artwork",
                  amd.get("artist") == "Iqra" and "Ovozli dars" in (amd.get("album") or "")
                  and any(str(src).endswith("/icons/icon-512.png") for src in (amd.get("artwork") or [])),
                  str(amd))
            acalls = amedia["handlerCalls"] or {}
            check("Audio Studio registers play, pause, seekbackward, seekforward, previoustrack, nexttrack",
                  all(acalls.get(k) for k in ("play", "pause", "seekbackward", "seekforward", "previoustrack", "nexttrack")), str(acalls))
            check("Audio Studio enables the iOS playback audio session", amedia["audioSessionType"] == "playback", str(amedia["audioSessionType"]))
            # Back to the mini-player: same audio continues and metadata stays
            page.locator("[data-testid='audio-back']").first.click()
            page.wait_for_timeout(700)
            check("persistent mini-player docks with play/expand/close",
                  page.locator("[data-testid='audio-mini-player']").count() == 1
                  and all(page.locator(f"[data-testid='audio-mini-{k}']").count() >= 1 for k in ("play", "expand", "close")))
            check("mini-player keeps Audio Studio metadata on the lock screen", (media_state(page)["metadata"] or {}).get("artist") == "Iqra")
        else:
            check("Audio Studio opens from Mashq", False)

        # Console errors: report (not fatal for third-party YouTube embed in headless)
        real_errors = [e for e in console_errors if "youtube" not in e.lower() and "googlevideo" not in e.lower()]
        check("no app console/page errors", len(real_errors) == 0, "; ".join(real_errors[:3]))

        browser.close()

    passed = sum(1 for _, ok in checks if ok)
    print(f"\n{passed}/{len(checks)} checks passed")
    sys.exit(0 if passed == len(checks) else 1)


if __name__ == "__main__":
    main()
