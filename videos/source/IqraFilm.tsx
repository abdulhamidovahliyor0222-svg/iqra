import React from 'react';
import {AbsoluteFill, Img, OffthreadVideo, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import logo from './logo.png';

/**
 * Iqra — kinetic SaaS launch ad (21 s, 30 fps).
 * Beat 1 (0–3s)   Heritage → Future hook: Khwarazm → Registan → Seoul, glowing girih star.
 * Beat 2 (3–7s)   Iqra Suzani Knot logo reveal + headline.
 * Beat 3 (7–12s)  AI Speaking Analyzer (|| pause chips, 74 → 94 odometer) + Ovozli dars waveform.
 * Beat 4 (12–16s) 100-pt mock + QR certificate + @iqra_uz_bot Telegram pop-in.
 * Beat 5 (16–21s) Bold CTA: iqra.useclasspilot.com · Free · Uzbek & English.
 * Real procedural audio beat is muxed afterwards with ffmpeg.
 */

type Lang = 'uz' | 'en';
const L = (lang: Lang, uz: string, en: string) => (lang === 'uz' ? uz : en);

const FONT = '"DejaVu Sans", "Noto Sans CJK KR", "Noto Sans KR", sans-serif';
const TURQ = '#38B2AC';
const MINT = '#A8E6DC';
const GOLD = '#EAB308';
const BG_DARK = '#0B2426';

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

/** Glowing Uzbek girih: 8-point star built from two rotated squares + inner rings. */
const Girih: React.FC<{size: number; frame: number; color?: string; opacity?: number; speed?: number}> = ({
  size, frame, color = MINT, opacity = 0.5, speed = 1,
}) => (
  <svg width={size} height={size} viewBox="0 0 200 200" style={{opacity}}>
    <g transform={`translate(100 100) rotate(${frame * 0.6 * speed})`} fill="none" stroke={color} strokeWidth="2.2">
      <rect x="-64" y="-64" width="128" height="128" />
      <rect x="-64" y="-64" width="128" height="128" transform="rotate(45)" />
      <rect x="-46" y="-46" width="92" height="92" transform="rotate(22.5)" />
      <circle r="40" />
      <circle r="18" />
      <circle r="5" fill={color} />
    </g>
  </svg>
);

/** Camera wrapper: spring zoom + slight 3D tilt per beat. */
const Camera: React.FC<{children: React.ReactNode; from?: number; duration: number; zoom?: [number, number]; tilt?: number}> = ({
  children, from = 0, duration, zoom = [1.08, 1], tilt = 0,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const local = frame - from;
  const s = spring({frame: local, fps, config: {damping: 200, stiffness: 110, mass: 0.8}});
  const scale = interpolate(s, [0, 1], zoom);
  const rotY = interpolate(s, [0, 1], [tilt, 0]);
  const opacity = interpolate(local, [0, 6, duration - 8, duration], [0, 1, 1, 0], clamp);
  return (
    <AbsoluteFill style={{opacity, transform: `perspective(1400px) scale(${scale}) rotateY(${rotY}deg)`}}>
      {children}
    </AbsoluteFill>
  );
};

const Tag: React.FC<{children: React.ReactNode; color?: string}> = ({children, color = MINT}) => (
  <div style={{display: 'inline-flex', alignItems: 'center', gap: 10, borderRadius: 999, border: `1.5px solid ${color}55`, background: `${color}16`, padding: '10px 22px', fontSize: 22, fontWeight: 700, letterSpacing: 3, color: '#fff'}}>
    ✦ {children}
  </div>
);

/* ── Beat 1 · Heritage → Future hook (0–90) ───────────────────────────────── */
const BeatHook: React.FC<{portrait: boolean; lang: Lang}> = ({portrait, lang}) => {
  const frame = useCurrentFrame();
  const cuts = [
    {at: 0, tag: L(lang, 'IX ASR · XORAZM', '9TH C. · KHWARAZM'), big: 'AL-XORAZMIY', sub: L(lang, '«Algoritm» so‘zi shu yerdan', 'The word «algorithm» starts here')},
    {at: 30, tag: L(lang, 'SAMARQAND · REGISTON', 'SAMARKAND · REGISTAN'), big: 'REGISTON', sub: L(lang, 'Yulduzlar va so‘zlar merosi', 'A heritage of stars and words')},
    {at: 60, tag: L(lang, 'SEOUL · KOREYA', 'SEOUL · KOREA'), big: 'SEOUL', sub: L(lang, 'Bilim endi yangi ufqqa', 'Knowledge reaches a new horizon')},
  ];
  const idx = frame < 30 ? 0 : frame < 60 ? 1 : 2;
  const c = cuts[idx];
  const local = frame - c.at;
  const {fps} = useVideoConfig();
  const s = spring({frame: local, fps, config: {damping: 16, stiffness: 190, mass: 0.6}});
  const slide = interpolate(s, [0, 1], [60, 0]);
  const bg = ['linear-gradient(140deg,#08191A 0%,#0E3A3C 55%,#1E6F73 100%)', 'linear-gradient(140deg,#142019 0%,#1E4A3E 55%,#C9A227 140%)', 'linear-gradient(140deg,#0A1420 0%,#123A3D 55%,#2F9E97 100%)'][idx];
  return (
    <AbsoluteFill style={{background: bg, fontFamily: FONT, overflow: 'hidden'}}>
      <div style={{position: 'absolute', right: portrait ? -120 : -60, top: portrait ? 120 : -40, opacity: 0.55}}>
        <Girih size={portrait ? 620 : 760} frame={frame * 1.6} color={idx === 1 ? GOLD : MINT} opacity={0.28} />
      </div>
      <div style={{position: 'absolute', left: portrait ? -140 : -80, bottom: -160, opacity: 0.5}}>
        <Girih size={portrait ? 480 : 560} frame={-frame * 1.2} color={TURQ} opacity={0.2} />
      </div>
      <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: portrait ? 54 : 96}}>
        <div style={{opacity: interpolate(local, [0, 5], [0, 1], clamp)}}>
          <Tag color={idx === 1 ? GOLD : MINT}>{c.tag}</Tag>
        </div>
        <div style={{marginTop: 26, fontSize: portrait ? 86 : 150, fontWeight: 900, lineHeight: 0.92, letterSpacing: -3, color: '#fff', transform: `translateY(${slide}px)`, textShadow: '0 24px 60px rgba(0,0,0,.45)', whiteSpace: portrait ? 'normal' : 'nowrap'}}>
          {c.big}
        </div>
        <div style={{marginTop: 20, fontSize: portrait ? 30 : 42, fontWeight: 800, color: idx === 1 ? '#F5D48A' : MINT, opacity: interpolate(s, [0, 1], [0, 1])}}>
          {c.sub}
        </div>
      </div>
      <AbsoluteFill style={{background: `linear-gradient(90deg, transparent 0%, rgba(255,255,255,${0.05 + Math.sin(frame / 4) * 0.03}) 50%, transparent 100%)`}} />
    </AbsoluteFill>
  );
};

/* ── Beat 2 · Iqra logo reveal (90–210) ───────────────────────────────────── */
const BeatLogo: React.FC<{portrait: boolean; lang: Lang}> = ({portrait, lang}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame, fps, config: {damping: 14, stiffness: 140, mass: 0.7}});
  const scale = interpolate(s, [0, 1], [0.55, 1]);
  const glow = 0.35 + Math.sin(frame / 12) * 0.12;
  const title = interpolate(frame, [14, 30], [0, 1], clamp);
  const sub = interpolate(frame, [30, 46], [0, 1], clamp);
  return (
    <AbsoluteFill style={{background: `radial-gradient(120% 120% at 50% 40%, #164A4C 0%, ${BG_DARK} 62%, #071819 100%)`, fontFamily: FONT, alignItems: 'center', justifyContent: 'center', overflow: 'hidden'}}>
      <div style={{position: 'absolute', width: portrait ? 620 : 760, height: portrait ? 620 : 760, borderRadius: '50%', background: TURQ, opacity: glow * 0.35, filter: 'blur(110px)'}} />
      <Img src={logo} style={{width: portrait ? 280 : 300, height: portrait ? 280 : 300, objectFit: 'contain', transform: `scale(${scale}) rotate(${interpolate(s, [0, 1], [-10, 0])}deg)`, filter: 'drop-shadow(0 30px 60px rgba(0,0,0,.5))'}} />
      <div style={{marginTop: portrait ? 20 : 8, fontSize: portrait ? 118 : 140, fontWeight: 900, letterSpacing: -4, color: '#fff', opacity: title, transform: `translateY(${interpolate(title, [0, 1], [26, 0])}px)`}}>
        Iqra
      </div>
      <div style={{marginTop: 10, fontSize: portrait ? 30 : 40, fontWeight: 800, color: MINT, opacity: sub, textAlign: 'center', padding: '0 40px', transform: `translateY(${interpolate(sub, [0, 1], [18, 0])}px)`}}>
        {L(lang, 'Koreys tili, KIIP va TOPIK — bitta platformada', 'Korean, KIIP & TOPIK — in one platform')}
      </div>
      <div style={{marginTop: 18, display: 'flex', gap: 12, opacity: sub, flexWrap: 'wrap', justifyContent: 'center'}}>
        {['0% → 100%', 'AI Ustoz', L(lang, 'Ovozli dars', 'Audio Studio'), 'Jamoa'].map((t) => (
          <span key={t} style={{borderRadius: 999, background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.16)', padding: '8px 18px', fontSize: portrait ? 20 : 24, fontWeight: 700, color: '#fff'}}>
            {t}
          </span>
        ))}
      </div>
    </AbsoluteFill>
  );
};

/* ── Beat 1 · Cinematic Heritage clip (0–150 = 0–5s) ───────────────────────── */
const BeatHeritage: React.FC<{portrait: boolean; lang: Lang}> = ({portrait, lang}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: frame - 8, fps, config: {damping: 16, stiffness: 150, mass: 0.7}});
  const line2 = spring({frame: frame - 26, fps, config: {damping: 16, stiffness: 150, mass: 0.7}});
  const zoom = interpolate(frame, [0, 150], [1.02, 1.14]);
  return (
    <AbsoluteFill style={{background: '#08191A', fontFamily: FONT, overflow: 'hidden'}}>
      <AbsoluteFill style={{transform: `scale(${zoom})`}}>
        <OffthreadVideo src={staticFile('iqra-heritage-16x9.mp4')} muted style={{width: '100%', height: '100%', objectFit: 'cover'}} />
      </AbsoluteFill>
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(6,20,22,0.25) 0%, rgba(6,20,22,0.55) 55%, rgba(6,20,22,0.9) 100%)'}} />
      <div style={{position: 'absolute', right: portrait ? -160 : -80, top: portrait ? 80 : -60, opacity: 0.5}}>
        <Girih size={portrait ? 560 : 700} frame={frame * 1.4} color={MINT} opacity={0.22} />
      </div>
      <div style={{position: 'absolute', left: portrait ? 36 : 80, right: portrait ? 36 : 80, bottom: portrait ? 90 : 76}}>
        <div style={{opacity: interpolate(frame, [4, 16], [0, 1], clamp)}}>
          <Tag color={GOLD}>{L(lang, 'IPAK YO‘LIDAN KOREYAGA', 'FROM THE SILK ROAD TO KOREA')}</Tag>
        </div>
        <div style={{marginTop: 20, fontSize: portrait ? 64 : 104, fontWeight: 900, lineHeight: 0.98, letterSpacing: -2.5, color: '#fff', textShadow: '0 24px 60px rgba(0,0,0,.65)', transform: `translateY(${interpolate(s, [0, 1], [50, 0])}px)`, opacity: s}}>
          {L(lang, 'Samarqand → Koreya', 'Samarkand → Korea')}
        </div>
        <div style={{marginTop: 12, fontSize: portrait ? 30 : 44, fontWeight: 800, color: MINT, opacity: line2, transform: `translateY(${interpolate(line2, [0, 1], [24, 0])}px)`}}>
          {L(lang, 'Ilm an’anasi davom etadi — bugun Iqra bilan', 'A tradition of learning continues — today with Iqra')}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ── Beat 2 · Cinematic study clip + Iqra Suzani Knot logo reveal (150–300 = 5–10s) ── */
const BeatStudy: React.FC<{portrait: boolean; lang: Lang}> = ({portrait, lang}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: frame - 14, fps, config: {damping: 14, stiffness: 140, mass: 0.7}});
  const scale = interpolate(s, [0, 1], [0.55, 1]);
  const textIn = spring({frame: frame - 22, fps, config: {damping: 16, stiffness: 150, mass: 0.7}});
  const zoom = interpolate(frame, [0, 150], [1.12, 1.0]);
  return (
    <AbsoluteFill style={{background: '#08191A', fontFamily: FONT, overflow: 'hidden'}}>
      <AbsoluteFill style={{transform: `scale(${zoom})`}}>
        <OffthreadVideo src={staticFile('iqra-study-16x9.mp4')} muted style={{width: '100%', height: '100%', objectFit: 'cover'}} />
      </AbsoluteFill>
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(6,26,28,0.72) 0%, rgba(6,26,28,0.5) 45%, rgba(6,26,28,0.88) 100%)'}} />
      <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', flexDirection: 'column', padding: portrait ? 40 : 60}}>
        <Img src={logo} style={{width: portrait ? 210 : 210, height: portrait ? 210 : 210, objectFit: 'contain', transform: `scale(${scale}) rotate(${interpolate(s, [0, 1], [-12, 0])}deg)`, filter: 'drop-shadow(0 30px 60px rgba(0,0,0,.6))'}} />
        <div style={{marginTop: 6, fontSize: portrait ? 104 : 126, fontWeight: 900, letterSpacing: -4, color: '#fff', opacity: s, textShadow: '0 20px 50px rgba(0,0,0,.6)'}}>
          Iqra
        </div>
        <div style={{marginTop: 10, fontSize: portrait ? 31 : 44, fontWeight: 900, color: MINT, textAlign: 'center', opacity: textIn, transform: `translateY(${interpolate(textIn, [0, 1], [26, 0])}px)`, textShadow: '0 12px 30px rgba(0,0,0,.6)'}}>
          {L(lang, 'Koreys tili, KIIP va TOPIK', 'Korean, KIIP & TOPIK')}
        </div>
        <div style={{marginTop: 16, display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center', opacity: textIn}}>
          {['0% → 100%', 'AI Ustoz', L(lang, 'Ovozli dars', 'Audio Studio'), '@iqra_uz_bot'].map((t) => (
            <span key={t} style={{borderRadius: 999, background: 'rgba(255,255,255,0.14)', border: '1px solid rgba(255,255,255,0.24)', padding: '8px 18px', fontSize: portrait ? 19 : 23, fontWeight: 800, color: '#fff', backdropFilter: 'blur(6px)'}}>
              {t}
            </span>
          ))}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ── Beat 3a · AI Speaking Analyzer (210–285) ─────────────────────────────── */
const BeatSpeaking: React.FC<{portrait: boolean; lang: Lang}> = ({portrait, lang}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const enter = spring({frame, fps, config: {damping: 16, stiffness: 150, mass: 0.7}});
  const score = Math.round(interpolate(frame, [18, 56], [74, 94], clamp));
  const chips = [
    {w: '안녕하세요', ok: true, pause: false},
    {w: '저는', ok: false, pause: true},
    {w: '학생이에요', ok: true, pause: false},
  ];
  return (
    <AbsoluteFill style={{background: 'linear-gradient(150deg,#0B2426 0%,#123C3E 55%,#1E6F73 100%)', fontFamily: FONT, padding: portrait ? 40 : 72, justifyContent: 'center', overflow: 'hidden'}}>
      <div style={{position: 'absolute', right: -40, top: -40}}>
        <Girih size={portrait ? 380 : 480} frame={frame} color={MINT} opacity={0.16} />
      </div>
      <div style={{fontSize: portrait ? 22 : 24, fontWeight: 800, letterSpacing: 4, color: MINT}}>{L(lang, 'AI GAPIRISH TAHLILI', 'AI SPEAKING ANALYZER')}</div>
      <div style={{marginTop: 14, fontSize: portrait ? 46 : 62, fontWeight: 900, color: '#fff', lineHeight: 1.02}}>
        {L(lang, 'Har bir so‘z — rangda.', 'Every word, colour-coded.')}
      </div>
      <div style={{marginTop: 28, transform: `perspective(1200px) rotateX(${interpolate(enter, [0, 1], [24, 0])}deg) translateY(${interpolate(enter, [0, 1], [50, 0])}px)`, background: 'rgba(255,255,255,0.94)', borderRadius: 28, padding: portrait ? 26 : 34, boxShadow: '0 40px 80px -20px rgba(0,0,0,.6)'}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap'}}>
          {chips.map((c, i) => {
            const on = frame > 10 + i * 5;
            return (
              <React.Fragment key={c.w}>
                <span style={{borderRadius: 12, padding: '8px 14px', fontSize: portrait ? 26 : 34, fontWeight: 800, color: c.ok ? '#1E8F5B' : '#C2453D', background: c.ok ? 'rgba(46,143,91,0.14)' : 'rgba(194,69,61,0.12)', border: `1.5px solid ${c.ok ? 'rgba(46,143,91,0.4)' : 'rgba(194,69,61,0.4)'}`, transform: on ? 'scale(1)' : 'scale(0.7)', opacity: on ? 1 : 0}}>
                  {c.w}
                </span>
                {c.pause && <span style={{fontSize: portrait ? 30 : 38, fontWeight: 900, color: '#C2453D', transform: `scale(${1 + Math.sin(frame / 5) * 0.12})`}}>||</span>}
              </React.Fragment>
            );
          })}
        </div>
        <div style={{marginTop: 22, display: 'flex', gap: 18, alignItems: 'flex-end'}}>
          <div style={{flex: 1}}>
            <div style={{fontSize: portrait ? 16 : 18, fontWeight: 700, color: '#4A5A55'}}>{L(lang, 'Referens', 'Reference')} · 2.3s</div>
            <div style={{marginTop: 8, height: 12, borderRadius: 999, background: '#E6E1D8', overflow: 'hidden'}}>
              <div style={{height: '100%', width: '64%', background: TURQ, borderRadius: 999}} />
            </div>
            <div style={{marginTop: 12, fontSize: portrait ? 16 : 18, fontWeight: 700, color: '#4A5A55'}}>{L(lang, 'Mening ovozim', 'My voice')} · 2.9s</div>
            <div style={{marginTop: 8, height: 12, borderRadius: 999, background: '#E6E1D8', overflow: 'hidden'}}>
              <div style={{height: '100%', width: `${interpolate(enter, [0, 1], [40, 86])}%`, background: GOLD, borderRadius: 999}} />
            </div>
          </div>
          <div style={{width: portrait ? 118 : 140, height: portrait ? 118 : 140, borderRadius: '50%', background: score >= 80 ? '#1E8F5B' : TURQ, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#fff', transform: `scale(${0.8 + enter * 0.2})`}}>
            <div style={{fontSize: portrait ? 46 : 56, fontWeight: 900, lineHeight: 1}}>{score}</div>
            <div style={{fontSize: 15, fontWeight: 700, opacity: 0.85}}>/ 100</div>
          </div>
        </div>
        <div style={{marginTop: 16, fontSize: portrait ? 18 : 22, fontWeight: 800, color: '#1E8F5B'}}>
          {score >= 90 ? L(lang, '✓ Maqsaddan o‘tdingiz — ajoyib temp!', '✓ Goal reached — great pace!') : L(lang, '↑ Yana bir urinish — 80+ maqsad', '↑ One more take — goal 80+')}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ── Beat 3b · Ovozli dars waveform (285–360) ─────────────────────────────── */
const BeatAudio: React.FC<{portrait: boolean; lang: Lang}> = ({portrait, lang}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const enter = spring({frame, fps, config: {damping: 16, stiffness: 150, mass: 0.7}});
  const bars = Array.from({length: portrait ? 22 : 34});
  return (
    <AbsoluteFill style={{background: 'linear-gradient(150deg,#0C2022 0%,#14383A 50%,#1E6F73 100%)', fontFamily: FONT, padding: portrait ? 40 : 72, justifyContent: 'center', overflow: 'hidden'}}>
      <div style={{fontSize: portrait ? 22 : 24, fontWeight: 800, letterSpacing: 4, color: MINT}}>{L(lang, 'OVOZLI DARS · QULFLANGAN EKRAN', 'AUDIO STUDIO · LOCKSCREEN')}</div>
      <div style={{marginTop: 14, fontSize: portrait ? 46 : 62, fontWeight: 900, color: '#fff', lineHeight: 1.02}}>
        {L(lang, 'Ekran o‘chsa ham yangraydi.', 'Keeps playing with the screen off.')}
      </div>
      <div style={{marginTop: 30, transform: `perspective(1200px) rotateY(${interpolate(enter, [0, 1], [-16, 0])}deg) translateY(${interpolate(enter, [0, 1], [40, 0])}px)`, background: 'rgba(255,255,255,0.95)', borderRadius: 28, padding: portrait ? 26 : 34, boxShadow: '0 40px 80px -20px rgba(0,0,0,.6)'}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 18}}>
          <div style={{width: 76, height: 76, borderRadius: '50%', background: '#1E6F73', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
            <div style={{width: 0, height: 0, borderTop: '16px solid transparent', borderBottom: '16px solid transparent', borderLeft: '26px solid #fff', marginLeft: 6}} />
          </div>
          <div style={{flex: 1}}>
            <div style={{fontSize: portrait ? 24 : 30, fontWeight: 900, color: '#15201D'}}>{L(lang, 'KIIP · Do‘konda suhbat', 'KIIP · At the shop')}</div>
            <div style={{fontSize: portrait ? 16 : 19, fontWeight: 700, color: '#68726B'}}>2/4 · 01:12 / 02:04 · 1.0×</div>
          </div>
        </div>
        <div style={{marginTop: 24, display: 'flex', alignItems: 'center', gap: portrait ? 4 : 6, height: 120}}>
          {bars.map((_, i) => {
            const h = 0.25 + 0.75 * Math.abs(Math.sin(frame / 6 + i * 0.7) * Math.cos(frame / 11 + i * 0.31));
            return <div key={i} style={{flex: 1, height: `${h * 100}%`, background: i % 7 === 0 ? GOLD : TURQ, borderRadius: 999, transformOrigin: 'center'}} />;
          })}
        </div>
        <div style={{marginTop: 18, display: 'flex', gap: 10, flexWrap: 'wrap'}}>
          {[L(lang, 'Lockscreen', 'Lockscreen'), L(lang, 'Mini-pleyer', 'Mini-player'), L(lang, 'AI Ustoz: kartalar', 'AI Ustoz cards'), 'UZ · EN'].map((t) => (
            <span key={t} style={{borderRadius: 999, padding: '8px 16px', background: '#E3F1EC', color: '#0E6655', fontSize: portrait ? 17 : 20, fontWeight: 800}}>{t}</span>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ── Beat 4 · Mock + QR Certificate + Telegram (360–480) ──────────────────── */
const BeatProof: React.FC<{portrait: boolean; lang: Lang}> = ({portrait, lang}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const a = spring({frame, fps, config: {damping: 16, stiffness: 150, mass: 0.7}});
  const score = Math.round(interpolate(frame, [4, 34], [0, 87], clamp));
  const tg = spring({frame: frame - 48, fps, config: {damping: 13, stiffness: 200, mass: 0.55}});
  const qr = Array.from({length: 49});
  const filled = (i: number) => (i * 7 + Math.floor(i / 7) * 3) % 5 < 3 || i < 3 || i % 7 === 0 || i % 7 === 6;
  return (
    <AbsoluteFill style={{background: 'linear-gradient(150deg,#0A1A1B 0%,#0F3B3A 50%,#1E6F73 100%)', fontFamily: FONT, padding: portrait ? 36 : 64, justifyContent: 'center', overflow: 'hidden'}}>
      <div style={{position: 'absolute', left: -60, bottom: -80}}>
        <Girih size={portrait ? 360 : 440} frame={frame} color={GOLD} opacity={0.14} />
      </div>
      <div style={{fontSize: portrait ? 22 : 24, fontWeight: 800, letterSpacing: 4, color: MINT}}>{L(lang, 'IMTIHON · SERTIFIKAT · TELEGRAM', 'MOCKS · CERTIFICATE · TELEGRAM')}</div>
      <div style={{marginTop: 14, fontSize: portrait ? 44 : 58, fontWeight: 900, color: '#fff', lineHeight: 1.03}}>
        {L(lang, 'Ball, QR sertifikat va xabar.', 'Score, QR certificate and a ping.')}
      </div>
      <div style={{marginTop: 26, display: 'flex', gap: 20, alignItems: 'stretch'}}>
        <div style={{flex: 1.15, transform: `perspective(1100px) rotateY(${interpolate(a, [0, 1], [14, 0])}deg) translateY(${interpolate(a, [0, 1], [40, 0])}px)`, background: 'rgba(255,255,255,0.95)', borderRadius: 26, padding: portrait ? 22 : 28, boxShadow: '0 40px 80px -20px rgba(0,0,0,.6)'}}>
          <div style={{fontSize: portrait ? 17 : 20, fontWeight: 800, color: '#0E6655'}}>📝 TOPIK II · 100-POINT MOCK</div>
          <div style={{display: 'flex', alignItems: 'flex-end', gap: 8, marginTop: 6}}>
            <span style={{fontSize: portrait ? 64 : 88, fontWeight: 900, lineHeight: 0.9, color: '#15201D'}}>{score}</span>
            <span style={{fontSize: portrait ? 20 : 26, fontWeight: 800, color: '#68726B'}}>/100</span>
          </div>
          {[
            {n: L(lang, 'Tinglash', 'Listening'), p: 92, c: '#1E8F5B'},
            {n: L(lang, 'O‘qish', 'Reading'), p: 68, c: '#B97A16'},
            {n: L(lang, 'Grammatika', 'Grammar'), p: 55, c: '#C2453D'},
          ].map((r) => (
            <div key={r.n} style={{marginTop: 10}}>
              <div style={{display: 'flex', justifyContent: 'space-between', fontSize: portrait ? 15 : 18, fontWeight: 700, color: '#4A5A55'}}>
                <span>{r.n}</span><span>{r.p}%</span>
              </div>
              <div style={{marginTop: 5, height: 10, borderRadius: 999, background: '#E6E1D8', overflow: 'hidden'}}>
                <div style={{height: '100%', width: `${r.p}%`, background: r.c}} />
              </div>
            </div>
          ))}
          <div style={{marginTop: 14, display: 'inline-block', borderRadius: 999, background: 'rgba(194,69,61,0.12)', color: '#C2453D', padding: '6px 14px', fontSize: portrait ? 15 : 18, fontWeight: 800}}>
            {L(lang, 'Eng zaif: Grammatika → mashq', 'Weakest: Grammar → practice')}
          </div>
        </div>
        <div style={{flex: 0.85, transform: `perspective(1100px) rotateY(${interpolate(a, [0, 1], [-14, 0])}deg) scale(${0.86 + a * 0.14})`, background: '#FFFDF7', borderRadius: 26, padding: portrait ? 20 : 24, border: '2px solid #E8D9B0', boxShadow: '0 40px 80px -20px rgba(0,0,0,.55)', display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
          <div style={{fontSize: portrait ? 16 : 20, fontWeight: 900, color: '#0E6655', letterSpacing: 2}}>IQRA CERTIFICATE</div>
          <div style={{marginTop: 10, display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 3, width: portrait ? 140 : 170, height: portrait ? 140 : 170}}>
            {qr.map((_, i) => (
              <div key={i} style={{borderRadius: 2, background: filled(i) ? '#15201D' : 'transparent'}} />
            ))}
          </div>
          <div style={{marginTop: 10, fontSize: portrait ? 15 : 18, fontWeight: 800, color: '#0E6655'}}>QR {L(lang, 'jonli tekshiruv', 'live verify')} ✓</div>
        </div>
      </div>
      <div style={{marginTop: 18, transform: `translateY(${interpolate(tg, [0, 1], [140, 0])}px) scale(${0.8 + tg * 0.2})`, opacity: tg, alignSelf: portrait ? 'stretch' : 'flex-start', display: 'flex', alignItems: 'center', gap: 14, background: '#0D1B20', border: '1px solid rgba(255,255,255,0.16)', borderRadius: 22, padding: portrait ? '14px 18px' : '16px 22px', boxShadow: '0 30px 60px -18px rgba(0,0,0,.7)'}}>
        <div style={{width: portrait ? 46 : 54, height: portrait ? 46 : 54, borderRadius: '50%', background: '#229ED9', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: portrait ? 24 : 28}}>✈︎</div>
        <div>
          <div style={{fontSize: portrait ? 17 : 21, fontWeight: 900, color: '#8FDCD5'}}>@iqra_uz_bot</div>
          <div style={{fontSize: portrait ? 17 : 22, fontWeight: 800, color: '#fff'}}>
            {L(lang, '📝 Mock 87/100 · +40 XP · Zaif: 문법', '📝 Mock 87/100 · +40 XP · Weak: grammar')}
          </div>
        </div>
        <div style={{marginLeft: 8, borderRadius: 999, background: '#1E8F5B', color: '#fff', fontSize: portrait ? 15 : 18, fontWeight: 900, padding: '8px 16px'}}>+10 XP!</div>
      </div>
    </AbsoluteFill>
  );
};

/* ── Beat 5 · Bold CTA (480–630) ──────────────────────────────────────────── */
const BeatCta: React.FC<{portrait: boolean; lang: Lang}> = ({portrait, lang}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame, fps, config: {damping: 15, stiffness: 130, mass: 0.7}});
  const pulse = 1 + Math.sin(frame / 12) * 0.03;
  return (
    <AbsoluteFill style={{background: `radial-gradient(120% 120% at 50% 35%, #1E6F73 0%, #0D3436 45%, ${BG_DARK} 100%)`, fontFamily: FONT, alignItems: 'center', justifyContent: 'center', overflow: 'hidden'}}>
      <div style={{position: 'absolute', width: portrait ? 560 : 700, height: portrait ? 560 : 700, borderRadius: '50%', background: GOLD, opacity: 0.16, filter: 'blur(120px)', transform: `scale(${pulse})`}} />
      <Img src={logo} style={{width: portrait ? 170 : 190, height: portrait ? 170 : 190, objectFit: 'contain', transform: `scale(${interpolate(s, [0, 1], [0.5, 1])})`}} />
      <div style={{marginTop: 10, fontSize: portrait ? 84 : 110, fontWeight: 900, letterSpacing: -3, color: '#fff'}}>Iqra</div>
      <div style={{marginTop: 12, fontSize: portrait ? 32 : 44, fontWeight: 900, color: '#fff', textAlign: 'center', padding: '0 30px', transform: `translateY(${interpolate(s, [0, 1], [30, 0])}px)`, opacity: s}}>
        {L(lang, 'Bugun 3 daqiqalik darsni boshlang', 'Start your 3-minute lesson today')}
      </div>
      <div style={{marginTop: 26, display: 'flex', gap: 14, alignItems: 'center', transform: `scale(${interpolate(s, [0, 1], [0.85, 1])})`}}>
        <span style={{borderRadius: 999, background: '#fff', color: '#10282A', fontSize: portrait ? 26 : 34, fontWeight: 900, padding: portrait ? '16px 28px' : '18px 44px'}}>
          iqra.useclasspilot.com
        </span>
      </div>
      <div style={{marginTop: 22, display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center', opacity: interpolate(frame, [14, 30], [0, 1], clamp)}}>
        {[L(lang, 'Bepul', 'Free'), 'Uzbek & English', 'AI Ustoz', 'QR certificate'].map((t) => (
          <span key={t} style={{borderRadius: 999, border: '1px solid rgba(255,255,255,0.22)', background: 'rgba(255,255,255,0.1)', color: '#fff', padding: '10px 22px', fontSize: portrait ? 22 : 26, fontWeight: 800}}>{t}</span>
        ))}
      </div>
    </AbsoluteFill>
  );
};

export const IqraFilm: React.FC<{lang: 'uz' | 'en'; portrait: boolean}> = ({lang, portrait}) => {
  const frame = useCurrentFrame();
  const total = 660;
  const progress = frame / total;
  return (
    <AbsoluteFill style={{background: BG_DARK, fontFamily: FONT, overflow: 'hidden'}}>
      <Sequence from={0} durationInFrames={150}>
        <BeatHeritage portrait={portrait} lang={lang} />
      </Sequence>
      <Sequence from={150} durationInFrames={150}>
        <BeatStudy portrait={portrait} lang={lang} />
      </Sequence>
      <Sequence from={300} durationInFrames={75}>
        <Camera duration={75} zoom={[1.08, 1]}>
          <BeatSpeaking portrait={portrait} lang={lang} />
        </Camera>
      </Sequence>
      <Sequence from={375} durationInFrames={75}>
        <Camera duration={75} zoom={[1.06, 1]} tilt={-6}>
          <BeatAudio portrait={portrait} lang={lang} />
        </Camera>
      </Sequence>
      <Sequence from={450} durationInFrames={120}>
        <Camera duration={120} zoom={[1.06, 1]}>
          <BeatProof portrait={portrait} lang={lang} />
        </Camera>
      </Sequence>
      <Sequence from={570} durationInFrames={90}>
        <BeatCta portrait={portrait} lang={lang} />
      </Sequence>

      {/* thin brand progress line (no slide counter) */}
      <div style={{position: 'absolute', left: 0, bottom: 0, height: 6, width: `${progress * 100}%`, background: `linear-gradient(90deg, ${TURQ}, ${GOLD})`, opacity: 0.9}} />
    </AbsoluteFill>
  );
};
