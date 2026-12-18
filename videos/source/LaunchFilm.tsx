import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  OffthreadVideo,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import logo from './logo.png';

/**
 * Iqra — Official Launch Film (56 s · 30 fps · 1680 frames)
 *
 * Beat 1 · 0–8s   Roots      — Al-Xorazmiy → Ibn Sino → Samarqand → O‘zbek yoshlari (heritage + Seoul night)
 * Beat 2 · 8–16s  Problem    — "Til — to‘siq emas" → scattered prep → Iqra logo sting
 * Beat 3 · 16–36s Product    — 0→100% · AI Ustoz 24/7 · Gapirish tahlili · KIIP/TOPIK · Ovozli darslar · Jamoa
 * Beat 4 · 36–48s Proof      — Jonli QR-sertifikat · 1 GB shaxsiy xotira · O‘zbek va Ingliz tilida
 * Beat 5 · 48–56s CTA        — Bugun boshlang · iqra.useclasspilot.com
 *
 * Every asset is original generated media (clips, soundtrack, voiceover) or a real Iqra UI screenshot.
 * Voiceover timing (seconds) — mirrored by build_audio.py:
 *   b1 0.35 · b2 8.40 · b3a 16.30 · b3b 19.85 · b3c 23.25 · b3d 26.65
 *   b3e 30.10 · b3f 33.05 · b4a 36.30 · b4b 40.25 · b4c 44.25 · b5 48.35
 */

type Lang = 'uz' | 'en';
const L = (lang: Lang, uz: string, en: string) => (lang === 'uz' ? uz : en);
const FONT = '"Noto Sans CJK KR", "Liberation Sans", sans-serif';
const TOTAL = 1680;

const C = {
  deep: '#051414',
  dark: '#0A2626',
  teal: '#145C5B',
  turq: '#2FB3AA',
  mint: '#9FE3DA',
  gold: '#F0C25B',
  goldSoft: '#FFE7AE',
  cream: '#FBF6EC',
  ink: '#132B29',
  ink2: '#3D544F',
  red: '#D2554D',
  green: '#2C9469',
  amber: '#D79A2B',
};

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

type Stage = {
  p: boolean;
  u: number;
  f: (landscape: number, portrait: number) => number;
  width: number;
  height: number;
  fps: number;
};
const StageCtx = React.createContext<Stage>({p: false, u: 1, f: (a) => a, width: 1280, height: 720, fps: 30});
const useStage = () => React.useContext(StageCtx);

/* ─────────────────────────── atoms ─────────────────────────── */

const Girih: React.FC<{size: number; frame: number; color?: string; opacity?: number; speed?: number}> = ({
  size,
  frame,
  color = C.mint,
  opacity = 0.3,
  speed = 1,
}) => (
  <svg width={size} height={size} viewBox="0 0 200 200" style={{opacity, display: 'block'}}>
    <g transform={`translate(100 100) rotate(${frame * 0.5 * speed})`} fill="none" stroke={color} strokeWidth="2.2">
      <rect x="-64" y="-64" width="128" height="128" />
      <rect x="-64" y="-64" width="128" height="128" transform="rotate(45)" />
      <rect x="-46" y="-46" width="92" height="92" transform="rotate(22.5)" />
      <circle r="40" />
      <circle r="18" />
      <circle r="5" fill={color} />
    </g>
  </svg>
);

const Pill: React.FC<{
  children: React.ReactNode;
  color?: string;
  size: number;
  ink?: boolean;
  style?: React.CSSProperties;
}> = ({children, color = C.mint, size, ink, style}) => (
  <div
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: size * 0.45,
      borderRadius: 999,
      border: `${Math.max(1.5, size * 0.075)}px solid ${color}66`,
      background: ink ? `${color}1F` : `${color}22`,
      padding: `${size * 0.42}px ${size * 0.95}px`,
      fontSize: size,
      fontWeight: 800,
      letterSpacing: `${size * 0.1}px`,
      color: ink ? C.ink : '#fff',
      fontFamily: FONT,
      whiteSpace: 'nowrap',
      ...style,
    }}
  >
    <span style={{width: size * 0.34, height: size * 0.34, borderRadius: 99, background: color, display: 'inline-block'}} />
    {children}
  </div>
);

/** Word-by-word kinetic headline. Splits on spaces and on explicit "\n" lines. */
const Words: React.FC<{
  text: string;
  at?: number;
  size: number;
  color?: string;
  weight?: number;
  stagger?: number;
  align?: 'left' | 'center';
  maxWidth?: number;
  shadow?: string;
  letterSpacing?: number;
  lineHeight?: number;
  gradient?: string;
  style?: React.CSSProperties;
}> = ({
  text,
  at = 0,
  size,
  color = '#fff',
  weight = 900,
  stagger = 3,
  align = 'left',
  maxWidth,
  shadow,
  letterSpacing = -0.03,
  lineHeight = 0.98,
  gradient,
  style,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  let idx = 0;
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: align === 'center' ? 'center' : 'flex-start',
        maxWidth,
        ...style,
      }}
    >
      {text.split('\n').map((line, li) => (
        <div
          key={li}
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: align === 'center' ? 'center' : 'flex-start',
            columnGap: size * 0.26,
            maxWidth,
          }}
        >
          {line.split(' ').map((w) => {
            const i = idx++;
            const sp = spring({frame: frame - at - i * stagger, fps, config: {damping: 13, stiffness: 190, mass: 0.55}});
            return (
              <span
                key={i}
                style={{
                  display: 'inline-block',
                  overflow: 'hidden',
                  paddingBottom: size * 0.12,
                  marginBottom: -size * 0.12,
                  whiteSpace: 'nowrap',
                }}
              >
                <span
                  style={{
                    display: 'inline-block',
                    fontFamily: FONT,
                    fontWeight: weight,
                    fontSize: size,
                    lineHeight,
                    letterSpacing: `${letterSpacing}em`,
                    color: gradient ? 'transparent' : color,
                    textShadow: gradient ? undefined : shadow,
                    ...(gradient
                      ? {
                          backgroundImage: gradient,
                          WebkitBackgroundClip: 'text',
                          backgroundClip: 'text',
                          WebkitTextFillColor: 'transparent',
                          filter: shadow ? `drop-shadow(${shadow.replace(/^0 /, '0 ')})` : undefined,
                        }
                      : null),
                    transform: `translateY(${(1 - sp) * 115}%)`,
                    opacity: sp,
                  }}
                >
                  {w}
                </span>
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
};

/** Scene wrapper: kinetic entry (zoom-punch / whip-slide / rise / fade) + quick fade-out. */
const Cut: React.FC<{
  dur: number;
  mode?: 'punch' | 'whipL' | 'whipR' | 'rise' | 'fade' | 'zoomout';
  flash?: boolean;
  children: React.ReactNode;
}> = ({dur, mode = 'punch', flash = false, children}) => {
  const frame = useCurrentFrame();
  const {fps, width} = useVideoConfig();
  const sp = spring({frame, fps, config: {damping: 200, stiffness: 240, mass: 0.55}});
  let tf = '';
  if (mode === 'punch') tf = `scale(${1.13 - 0.13 * sp})`;
  if (mode === 'zoomout') tf = `scale(${0.9 + 0.1 * sp})`;
  if (mode === 'whipL') tf = `translateX(${(1 - sp) * -60}%) skewX(${(1 - sp) * -7}deg)`;
  if (mode === 'whipR') tf = `translateX(${(1 - sp) * 60}%) skewX(${(1 - sp) * 7}deg)`;
  if (mode === 'rise') tf = `translateY(${(1 - sp) * 9}%) scale(${1.04 - 0.04 * sp})`;
  const opIn = mode === 'fade' ? interpolate(frame, [0, 7], [0, 1], clamp) : interpolate(frame, [0, 2.5], [0.35, 1], clamp);
  const opOut = interpolate(frame, [dur - 5, dur], [1, 0], clamp);
  return (
    <AbsoluteFill style={{overflow: 'hidden', opacity: Math.min(opIn, opOut), transform: tf, width, height: '100%'}}>
      {children}
      {flash ? (
        <AbsoluteFill
          style={{background: '#fff', opacity: interpolate(frame, [0, 1, 6], [0.5, 0.26, 0], clamp), pointerEvents: 'none'}}
        />
      ) : null}
    </AbsoluteFill>
  );
};

const ClipBg: React.FC<{
  src: string;
  startFrom?: number;
  z0?: number;
  z1?: number;
  dur: number;
  pos?: string;
  bright?: number;
}> = ({src, startFrom = 0, z0 = 1.05, z1 = 1.13, dur, pos = 'center', bright}) => {
  const frame = useCurrentFrame();
  const zoom = interpolate(frame, [0, dur], [z0, z1]);
  return (
    <AbsoluteFill style={{transform: `scale(${zoom})`, filter: bright ? `brightness(${bright})` : undefined}}>
      <OffthreadVideo
        src={staticFile(src)}
        muted
        startFrom={startFrom}
        style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: pos}}
      />
    </AbsoluteFill>
  );
};

type Region = {x: number; y: number; w: number; h: number};

const ShotCrop: React.FC<{
  src: string;
  srcW: number;
  srcH: number;
  region?: Region;
  width: number;
  radius?: number;
  style?: React.CSSProperties;
  children?: React.ReactNode;
}> = ({src, srcW, srcH, region, width, radius = 0, style, children}) => {
  const r = region ?? {x: 0, y: 0, w: srcW, h: srcH};
  const scale = width / r.w;
  const h = r.h * scale;
  return (
    <div style={{position: 'relative', width, height: h, borderRadius: radius, overflow: 'hidden', ...style}}>
      <Img
        src={staticFile(src)}
        style={{
          position: 'absolute',
          left: -r.x * scale,
          top: -r.y * scale,
          width: srcW * scale,
          height: srcH * scale,
          maxWidth: 'none',
          display: 'block',
        }}
      />
      {children}
    </div>
  );
};

const Phone: React.FC<{
  src: string;
  srcW: number;
  srcH: number;
  screenW: number;
  region?: Region;
  glow?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
}> = ({src, srcW, srcH, screenW, region, glow, style, children}) => {
  const r = region ?? {x: 0, y: 0, w: srcW, h: srcH};
  const scale = screenW / r.w;
  const screenH = r.h * scale;
  // sleek, slim titanium/graphite bezel: ~8px on the 250px screen, concentric corners
  const bezel = Math.max(5.5, screenW * 0.031);
  const rad = screenW * 0.125;
  const outerRad = rad + bezel;
  return (
    <div
      style={{
        position: 'relative',
        width: screenW + bezel * 2,
        height: screenH + bezel * 2,
        borderRadius: outerRad,
        padding: bezel,
        boxSizing: 'content-box',
        background: 'linear-gradient(145deg, #37444A 0%, #222D31 24%, #141B1E 52%, #1D282C 76%, #2F3C42 100%)',
        boxShadow: `0 0 0 1px rgba(255,255,255,.2), inset 0 0 0 0.6px rgba(255,255,255,.16), 0 ${screenH * 0.03}px ${screenH * 0.06}px rgba(0,0,0,.34), 0 1px 3px rgba(0,0,0,.24)${glow ? `, 0 0 ${screenW * 0.42}px ${glow}` : ''}`,
        ...style,
      }}
    >
      <div
        style={{
          position: 'relative',
          width: screenW,
          height: screenH,
          borderRadius: rad,
          overflow: 'hidden',
          background: '#fff',
          boxShadow: 'inset 0 0 0 1px rgba(0,0,0,.05)',
        }}
      >
        <Img
          src={staticFile(src)}
          style={{
            position: 'absolute',
            left: -r.x * scale,
            top: -r.y * scale,
            width: srcW * scale,
            height: srcH * scale,
            maxWidth: 'none',
            display: 'block',
          }}
        />
        {children}
      </div>
    </div>
  );
};

const BrowserCard: React.FC<{
  src: string;
  srcW: number;
  srcH: number;
  region?: Region;
  width: number;
  style?: React.CSSProperties;
  children?: React.ReactNode;
}> = ({src, srcW, srcH, region, width, style, children}) => {
  const r = region ?? {x: 0, y: 0, w: srcW, h: srcH};
  const scale = width / r.w;
  const ch = r.h * scale;
  const bar = Math.max(20, width * 0.05);
  const rad = width * 0.026;
  return (
    <div
      style={{
        width,
        borderRadius: rad * 2.4,
        overflow: 'hidden',
        background: '#fff',
        boxShadow: '0 44px 90px rgba(0,0,0,.55), 0 0 0 1px rgba(255,255,255,.18)',
        ...style,
      }}
    >
      <div
        style={{
          height: bar,
          background: '#E9EEEA',
          display: 'flex',
          alignItems: 'center',
          gap: bar * 0.2,
          padding: `0 ${bar * 0.42}px`,
          boxSizing: 'border-box',
        }}
      >
        {['#F26A5A', '#F5BF4F', '#5FC97E'].map((c) => (
          <div key={c} style={{width: bar * 0.26, height: bar * 0.26, borderRadius: 99, background: c}} />
        ))}
        <div
          style={{
            marginLeft: bar * 0.3,
            flex: 1,
            height: bar * 0.62,
            borderRadius: 999,
            background: '#fff',
            display: 'flex',
            alignItems: 'center',
            paddingLeft: bar * 0.36,
            fontSize: bar * 0.42,
            fontFamily: FONT,
            fontWeight: 700,
            color: '#60706A',
            letterSpacing: 0,
          }}
        >
          iqra.useclasspilot.com
        </div>
      </div>
      <div style={{position: 'relative', width, height: ch, overflow: 'hidden'}}>
        <Img
          src={staticFile(src)}
          style={{
            position: 'absolute',
            left: -r.x * scale,
            top: -r.y * scale,
            width: srcW * scale,
            height: srcH * scale,
            maxWidth: 'none',
            display: 'block',
          }}
        />
        {children}
      </div>
    </div>
  );
};

const StepDots: React.FC<{idx: number; ink?: boolean}> = ({idx, ink}) => {
  const s = useStage();
  return (
    <div
      style={{
        position: 'absolute',
        top: s.f(32, 54),
        right: s.f(56, 40),
        display: 'flex',
        alignItems: 'center',
        gap: s.f(10, 8),
        zIndex: 20,
        fontFamily: FONT,
      }}
    >
      <span
        style={{
          fontSize: s.f(20, 18),
          fontWeight: 800,
          letterSpacing: '0.14em',
          color: ink ? 'rgba(19,43,41,.55)' : 'rgba(255,255,255,.68)',
        }}
      >
        0{idx + 1} / 06
      </span>
      {Array.from({length: 6}).map((_, i) => (
        <span
          key={i}
          style={{
            width: i === idx ? s.f(30, 26) : s.f(9, 8),
            height: s.f(9, 8),
            borderRadius: 999,
            background: i === idx ? (ink ? C.teal : C.gold) : ink ? 'rgba(19,43,41,.2)' : 'rgba(255,255,255,.28)',
          }}
        />
      ))}
    </div>
  );
};

/* ─────────────────────── Beat 1 · ROOTS (0–240) ─────────────────────── */

const RootNameCut: React.FC<{
  kicker: string;
  name: string;
  sub: string;
  from: number;
  z0: number;
  z1: number;
  dur: number;
}> = ({kicker, name, sub, from, z0, z1, dur}) => {
  const s = useStage();
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const pillS = spring({frame, fps, config: {damping: 14, stiffness: 200, mass: 0.6}});
  return (
    <AbsoluteFill style={{overflow: 'hidden', background: '#061818', fontFamily: FONT}}>
      <ClipBg src="iqra-heritage-16x9.mp4" startFrom={from} z0={z0} z1={z1} dur={dur} pos="50% 42%" />
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(180deg, rgba(5,18,20,.58) 0%, rgba(5,18,20,0) 36%, rgba(5,18,20,.5) 64%, rgba(5,18,20,.94) 100%)',
        }}
      />
      <div style={{position: 'absolute', left: s.f(80, 44), right: s.f(80, 44), bottom: s.f(68, 118)}}>
        <div style={{opacity: pillS, transform: `translateY(${interpolate(pillS, [0, 1], [18, 0])}px)`}}>
          <Pill color={C.gold} size={s.f(21, 18)}>
            {kicker}
          </Pill>
        </div>
        <div style={{marginTop: s.f(18, 16)}}>
          <Words text={name} at={1} size={s.f(122, 82)} stagger={0} color="#fff" shadow="0 18px 50px rgba(0,0,0,.6)" />
        </div>
        <div style={{marginTop: s.f(8, 6)}}>
          <Words text={sub} at={7} size={s.f(38, 30)} weight={800} color={C.mint} stagger={2} shadow="0 8px 24px rgba(0,0,0,.65)" />
        </div>
      </div>
    </AbsoluteFill>
  );
};

const RootsFuture: React.FC<{lang: Lang}> = ({lang}) => {
  const s = useStage();
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const pillS = spring({frame, fps, config: {damping: 14, stiffness: 200, mass: 0.6}});
  const cutFlash = interpolate(frame, [70, 73, 82], [0, 0.6, 0], clamp);
  return (
    <AbsoluteFill style={{background: '#041414', overflow: 'hidden', fontFamily: FONT}}>
      <Sequence durationInFrames={72}>
        <ClipBg src="iqra-heritage-16x9.mp4" startFrom={110} z0={1.02} z1={1.1} dur={72} pos="50% 46%" />
      </Sequence>
      <Sequence from={72} durationInFrames={58}>
        <ClipBg src="iqra-clip3-seoul-night-16x9.mp4" startFrom={0} z0={1.06} z1={1.15} dur={58} pos="50% 50%" />
      </Sequence>
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(180deg, rgba(4,16,18,.55) 0%, rgba(4,16,18,.05) 28%, rgba(4,16,18,.42) 60%, rgba(4,16,18,.94) 100%)',
        }}
      />
      <div style={{position: 'absolute', left: s.f(80, 40), top: s.f(58, 96), opacity: pillS, transform: `translateY(${interpolate(pillS, [0, 1], [-14, 0])}px)`}}>
        <Pill color={C.gold} size={s.f(22, 19)}>
          {L(lang, 'SAMARQAND → SEOUL', 'SAMARKAND → SEOUL')}
        </Pill>
      </div>
      <AbsoluteFill
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: `0 ${s.f(64, 34)}px`,
        }}
      >
        <Words
          text={L(lang, 'O‘ZBEK YOSHLARI', 'UZBEK YOUTH')}
          at={-2}
          size={s.f(104, 68)}
          stagger={3}
          align="center"
          color="#fff"
          shadow="0 18px 50px rgba(0,0,0,.65)"
        />
        <div style={{height: s.f(4, 4)}} />
        <Words
          text={L(lang, 'DUNYONI ZABT ETMOQDA', 'ARE TAKING ON THE WORLD')}
          at={7}
          size={s.f(104, 68)}
          stagger={3}
          align="center"
          maxWidth={s.f(1180, 660)}
          gradient={`linear-gradient(180deg, #FFF4D4 0%, ${C.gold} 100%)`}
          shadow="0 14px 40px rgba(0,0,0,.6)"
        />
        <div style={{marginTop: s.f(22, 18)}}>
          <Words
            text={L(lang, 'Va endi — Koreyada', 'And now — in Korea')}
            at={20}
            size={s.f(38, 30)}
            stagger={2}
            weight={800}
            align="center"
            color={C.mint}
            shadow="0 8px 24px rgba(0,0,0,.7)"
          />
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{background: '#fff', opacity: cutFlash}} />
    </AbsoluteFill>
  );
};

/* ─────────────────────── Beat 2 · PROBLEM (240–480) ─────────────────────── */

const ProblemCut: React.FC<{lang: Lang}> = ({lang}) => {
  const s = useStage();
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: '#061818', overflow: 'hidden', fontFamily: FONT}}>
      <ClipBg
        src="iqra-clip4-student-korea-16x9.mp4"
        startFrom={0}
        z0={1.04}
        z1={1.14}
        dur={102}
        pos={s.p ? '58% 30%' : '64% 40%'}
      />
      <AbsoluteFill
        style={{
          background: s.p
            ? 'linear-gradient(180deg, rgba(4,18,20,.72) 0%, rgba(4,18,20,.16) 28%, rgba(4,18,20,.55) 55%, rgba(4,18,20,.96) 92%)'
            : 'linear-gradient(96deg, rgba(4,18,20,.95) 0%, rgba(4,18,20,.82) 36%, rgba(4,18,20,.18) 66%, rgba(4,18,20,.5) 100%)',
        }}
      />
      <div style={{position: 'absolute', left: s.f(80, 40), right: s.f(80, 40), bottom: s.f(62, 92)}}>
        <div style={{opacity: Math.min(1, frame / 5)}}>
          <Pill color={C.gold} size={s.f(22, 18)}>
            {L(lang, 'KOREYA · BUGUN', 'KOREA · TODAY')}
          </Pill>
        </div>
        <div style={{marginTop: s.f(18, 16)}}>
          <Words
            text={L(lang, 'KOREYAGA KELGANDA', 'WHEN YOU COME TO KOREA')}
            at={4}
            size={s.f(30, 26)}
            weight={800}
            color={C.mint}
            stagger={2}
            letterSpacing={0.16}
            shadow="0 8px 20px rgba(0,0,0,.6)"
          />
        </div>
        <div style={{marginTop: s.f(10, 8)}}>
          <Words
            text={L(lang, 'TIL — TO‘SIQ EMAS.', 'LANGUAGE IS NOT A BARRIER.')}
            at={8}
            size={s.f(104, 72)}
            stagger={4}
            maxWidth={s.f(1120, 640)}
            color="#fff"
            shadow="0 20px 50px rgba(0,0,0,.65)"
          />
        </div>
        <div style={{marginTop: s.f(18, 14)}}>
          <Words
            text={L(
              lang,
              'Koreyaga kelganda, til to‘sig‘i bo‘lmasligi kerak.',
              'Language should never be the barrier when you come to Korea.',
            )}
            at={22}
            size={s.f(34, 29)}
            weight={700}
            stagger={1.4}
            maxWidth={s.f(900, 620)}
            color={C.mint}
            shadow="0 8px 22px rgba(0,0,0,.7)"
          />
        </div>
      </div>
    </AbsoluteFill>
  );
};

const ScatterCut: React.FC<{lang: Lang}> = ({lang}) => {
  const s = useStage();
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const chips =
    lang === 'uz'
      ? ['KIIP?', 'TOPIK?', 'Suhbat?', 'Talaffuz?', 'Grammatika?', 'Vaqt?']
      : ['KIIP?', 'TOPIK?', 'Speaking?', 'Pronunciation?', 'Grammar?', 'Time?'];
  const pos = s.p
    ? [
        {x: 5, y: 8, r: -8},
        {x: 58, y: 6, r: 7},
        {x: 4, y: 22, r: 5},
        {x: 58, y: 28, r: -6},
        {x: 7, y: 69, r: 6},
        {x: 60, y: 77, r: -5},
      ]
    : [
        {x: 4, y: 8, r: -9},
        {x: 74, y: 7, r: 8},
        {x: 3, y: 21, r: 6},
        {x: 64, y: 21, r: -7},
        {x: 8, y: 72, r: 5},
        {x: 69, y: 76, r: -6},
      ];
  const dim = interpolate(frame, [34, 48], [1, 0.3], clamp);
  const sweep = interpolate(
    spring({frame: frame - 8, fps, config: {damping: 200, stiffness: 120, mass: 0.7}}),
    [0, 1],
    [0, 100],
  );
  return (
    <AbsoluteFill
      style={{
        background: 'radial-gradient(120% 130% at 50% 42%, #154B4B 0%, #0A2828 48%, #051616 100%)',
        overflow: 'hidden',
        fontFamily: FONT,
      }}
    >
      <div style={{position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%,-50%)'}}>
        <Girih size={s.u * (s.p ? 760 : 920)} frame={frame * 0.8} color={C.mint} opacity={0.12} />
      </div>
      {chips.map((w, i) => {
        const sp = spring({frame: frame - i * 2, fps, config: {damping: 12, stiffness: 220, mass: 0.55}});
        const bob = Math.sin(frame / 9 + i * 1.7) * 6 * s.u;
        const p = pos[i];
        return (
          <div
            key={w}
            style={{
              position: 'absolute',
              left: `${p.x}%`,
              top: `${p.y}%`,
              transform: `translateY(${bob}px) rotate(${p.r + Math.sin(frame / 14 + i) * 2}deg) scale(${sp})`,
              opacity: Math.min(1, sp * 1.3) * dim,
            }}
          >
            <div
              style={{
                borderRadius: 999,
                border: `1.5px solid ${C.gold}66`,
                background: 'rgba(240,194,91,.12)',
                color: C.goldSoft,
                padding: `${s.f(12, 9)}px ${s.f(24, 16)}px`,
                fontSize: s.f(32, 25),
                fontWeight: 800,
                whiteSpace: 'nowrap',
                fontFamily: FONT,
              }}
            >
              {w}
            </div>
          </div>
        );
      })}
      <AbsoluteFill
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: `0 ${s.f(60, 36)}px`,
        }}
      >
        <Words
          text={L(lang, 'PAROKANDA.', 'SCATTERED.')}
          at={4}
          size={s.f(140, 88)}
          stagger={0}
          align="center"
          color="#fff"
          shadow="0 20px 60px rgba(0,0,0,.6)"
        />
        <div
          style={{
            width: `${sweep}%`,
            maxWidth: s.f(640, 430),
            height: s.f(8, 6),
            borderRadius: 999,
            background: `linear-gradient(90deg, ${C.gold}, ${C.turq})`,
            marginTop: s.f(2, 4),
          }}
        />
        <div style={{marginTop: s.f(22, 18)}}>
          <Words
            text={L(
              lang,
              'KIIP, TOPIK, suhbat, talaffuz — har biri boshqa joyda.',
              'KIIP, TOPIK, speaking, pronunciation — each in a different place.',
            )}
            at={16}
            size={s.f(32, 27)}
            weight={700}
            stagger={1.2}
            align="center"
            maxWidth={s.f(880, 600)}
            color={C.mint}
            shadow="0 8px 22px rgba(0,0,0,.6)"
          />
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const LogoSting: React.FC<{lang: Lang}> = ({lang}) => {
  const s = useStage();
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const sp = spring({frame, fps, config: {damping: 12, stiffness: 150, mass: 0.6}});
  const glow = 0.42 + Math.sin(frame / 8) * 0.12;
  return (
    <AbsoluteFill
      style={{
        background: 'radial-gradient(120% 120% at 50% 42%, #17595A 0%, #0B2B2B 58%, #051616 100%)',
        alignItems: 'center',
        justifyContent: 'center',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        fontFamily: FONT,
      }}
    >
      <div
        style={{
          position: 'absolute',
          width: s.u * (s.p ? 620 : 820),
          height: s.u * (s.p ? 620 : 820),
          borderRadius: '50%',
          background: C.turq,
          opacity: 0.26,
          filter: 'blur(120px)',
          transform: `scale(${glow + 0.8})`,
        }}
      />
      <div style={{position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%,-50%)'}}>
        <Girih size={s.u * (s.p ? 700 : 900)} frame={frame * 2.2} color={C.gold} opacity={0.16} />
      </div>
      <Img
        src={logo}
        style={{
          width: s.f(170, 138),
          height: s.f(170, 138),
          objectFit: 'contain',
          transform: `scale(${interpolate(sp, [0, 1], [0.35, 1])}) rotate(${interpolate(sp, [0, 1], [-16, 0])}deg)`,
          filter: 'drop-shadow(0 26px 50px rgba(0,0,0,.55))',
        }}
      />
      <div style={{marginTop: s.f(2, 2)}}>
        <Words text="Iqra" at={4} size={s.f(146, 102)} stagger={0} align="center" color="#fff" shadow="0 20px 50px rgba(0,0,0,.55)" />
      </div>
      <div style={{marginTop: s.f(6, 6)}}>
        <Words
          text={L(lang, 'Koreys tili, KIIP va TOPIK — bitta platformada', 'Korean, KIIP & TOPIK — in one platform')}
          at={12}
          size={s.f(34, 28)}
          weight={800}
          stagger={1.5}
          align="center"
          maxWidth={s.f(980, 620)}
          color={C.mint}
          shadow="0 8px 24px rgba(0,0,0,.6)"
        />
      </div>
      <div
        style={{
          marginTop: s.f(20, 18),
          display: 'flex',
          gap: s.f(12, 10),
          flexWrap: 'wrap',
          justifyContent: 'center',
          padding: `0 ${s.f(0, 30)}px`,
        }}
      >
        {['0% → 100%', 'AI Ustoz', L(lang, 'Ovozli darslar', 'Audio lessons'), L(lang, 'Jamoa', 'Community')].map((t, i) => {
          const c = spring({frame: frame - 18 - i * 3, fps, config: {damping: 13, stiffness: 200, mass: 0.55}});
          return (
            <span
              key={t}
              style={{
                borderRadius: 999,
                background: 'rgba(255,255,255,.11)',
                border: '1px solid rgba(255,255,255,.2)',
                padding: `${s.f(9, 8)}px ${s.f(20, 16)}px`,
                fontSize: s.f(24, 21),
                fontWeight: 800,
                color: '#fff',
                transform: `scale(${c})`,
                opacity: c,
              }}
            >
              {t}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

/* ─────────────────────── Beat 3 · PRODUCT (480–1080) ─────────────────────── */

const ProductTrack: React.FC<{lang: Lang}> = ({lang}) => {
  const s = useStage();
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const align = s.p ? ('center' as const) : ('left' as const);
  const n = Math.round(interpolate(frame, [10, 54], [0, 100], clamp));
  const fill = interpolate(frame, [10, 54], [0, 1], clamp);
  const phs = spring({frame: frame - 3, fps, config: {damping: 15, stiffness: 110, mass: 0.8}});
  const bob = Math.sin(frame / 16) * 6 * s.u;
  const phone = (
    <div
      style={{
        position: 'relative',
        transform: `perspective(1600px) rotateY(${interpolate(phs, [0, 1], [20, 0])}deg) rotateZ(${interpolate(phs, [0, 1], [5, 1.8])}deg) translateY(${interpolate(phs, [0, 1], [80, 0])}px) scale(${interpolate(phs, [0, 1], [0.82, 1])})`,
      }}
    >
      <div
        style={{
          position: 'absolute',
          inset: '-12%',
          borderRadius: '50%',
          background: `radial-gradient(50% 50% at 50% 50%, ${C.turq}88 0%, transparent 70%)`,
          filter: 'blur(34px)',
          opacity: 0.85,
        }}
      />
      <Phone
        src={lang === 'uz' ? 'shots/bugun-mobile-v15.png' : 'shots/bugun-en-mobile.png'}
        srcW={lang === 'uz' ? 390 : 780}
        srcH={lang === 'uz' ? 844 : 1688}
        screenW={s.f(250, 280)}
        glow="rgba(47,179,170,.45)"
      />
      <div
        style={{
          position: 'absolute',
          left: s.f(-70, -44),
          top: '15%',
          transform: `translateY(${bob}px)`,
          borderRadius: s.f(18, 14),
          background: 'rgba(8,32,32,.78)',
          border: '1px solid rgba(159,227,218,.4)',
          backdropFilter: 'blur(10px)',
          padding: `${s.f(12, 9)}px ${s.f(18, 13)}px`,
          fontFamily: FONT,
          color: '#fff',
          boxShadow: '0 18px 40px rgba(0,0,0,.45)',
          whiteSpace: 'nowrap',
        }}
      >
        <div style={{fontSize: s.f(28, 23), fontWeight: 900, color: C.mint, lineHeight: 1.05}}>46%</div>
        <div style={{fontSize: s.f(16, 14), fontWeight: 700, opacity: 0.82}}>{L(lang, 'yo‘nalish', 'track')}</div>
      </div>
      <div
        style={{
          position: 'absolute',
          right: s.f(-66, -40),
          bottom: '14%',
          transform: `translateY(${-bob}px)`,
          borderRadius: s.f(18, 14),
          background: 'rgba(8,32,32,.78)',
          border: '1px solid rgba(240,194,91,.45)',
          backdropFilter: 'blur(10px)',
          padding: `${s.f(12, 9)}px ${s.f(18, 13)}px`,
          fontFamily: FONT,
          color: '#fff',
          boxShadow: '0 18px 40px rgba(0,0,0,.45)',
          whiteSpace: 'nowrap',
        }}
      >
        <div style={{fontSize: s.f(28, 23), fontWeight: 900, color: C.gold, lineHeight: 1.05}}>0/7</div>
        <div style={{fontSize: s.f(16, 14), fontWeight: 700, opacity: 0.82}}>{L(lang, 'dars', 'lessons')}</div>
      </div>
    </div>
  );
  const text = (
    <>
      <div style={{opacity: Math.min(1, frame / 5)}}>
        <Pill color={C.mint} size={s.f(20, 18)}>
          {L(lang, 'YO‘NALISH · 0% → 100%', 'TRACK · 0% → 100%')}
        </Pill>
      </div>
      <div
        style={{
          marginTop: s.f(10, 8),
          fontSize: s.f(190, 136),
          fontWeight: 900,
          lineHeight: 0.92,
          letterSpacing: '-0.05em',
          fontVariantNumeric: 'tabular-nums',
          backgroundImage: `linear-gradient(180deg,#FFFFFF 5%, ${C.mint} 95%)`,
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          filter: 'drop-shadow(0 16px 36px rgba(0,0,0,.45))',
          fontFamily: FONT,
        }}
      >
        {n}%
      </div>
      <div style={{marginTop: s.f(8, 4)}}>
        <Words
          text={L(lang, 'Noldan yuz foizgacha.', 'From zero to a hundred.')}
          at={6}
          size={s.f(54, 40)}
          stagger={2.5}
          align={align}
          maxWidth={s.f(560, 640)}
          color="#fff"
          shadow="0 12px 30px rgba(0,0,0,.5)"
        />
      </div>
      <div style={{marginTop: s.f(22, 18), width: '100%', maxWidth: s.f(540, 600)}}>
        <div style={{height: s.f(14, 12), borderRadius: 999, background: 'rgba(255,255,255,.14)', overflow: 'hidden'}}>
          <div
            style={{
              width: `${fill * 100}%`,
              height: '100%',
              borderRadius: 999,
              background: `linear-gradient(90deg, ${C.turq}, ${C.mint} 60%, ${C.gold})`,
              boxShadow: `0 0 24px ${C.gold}`,
            }}
          />
        </div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            marginTop: s.f(8, 6),
            fontSize: s.f(18, 16),
            fontWeight: 800,
            color: 'rgba(255,255,255,.62)',
            letterSpacing: '0.06em',
            fontFamily: FONT,
          }}
        >
          <span>0%</span>
          <span>100%</span>
        </div>
      </div>
      <div style={{marginTop: s.f(14, 12)}}>
        <Words
          text={L(
            lang,
            'Har kuni — yakuniy maqsadga bir qadam. 3 daqiqalik darslar.',
            'Every day — one step toward your final goal. 3-minute lessons.',
          )}
          at={18}
          size={s.f(28, 24)}
          weight={700}
          stagger={1.2}
          align={align}
          maxWidth={s.f(540, 600)}
          color="rgba(255,255,255,.84)"
        />
      </div>
    </>
  );
  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(120% 130% at ${s.p ? '50%' : '80%'} 26%, #17605E 0%, #0A2C2C 46%, #061919 100%)`,
        overflow: 'hidden',
        fontFamily: FONT,
      }}
    >
      <div style={{position: 'absolute', right: s.f(-110, -140), top: s.f(-140, -180)}}>
        <Girih size={s.u * (s.p ? 520 : 720)} frame={frame * 1.1} color={C.mint} opacity={0.16} />
      </div>
      <div style={{position: 'absolute', left: s.f(-140, -120), bottom: s.f(-200, -180)}}>
        <Girih size={s.u * (s.p ? 420 : 560)} frame={-frame * 0.9} color={C.gold} opacity={0.1} />
      </div>
      <StepDots idx={0} />
      {s.p ? (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: `${s.f(0, 92)}px ${s.f(0, 40)}px ${s.f(0, 36)}px`,
          }}
        >
          <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: s.f(0, 26)}}>{text}</div>
          <div style={{marginBottom: s.f(0, 16)}}>{phone}</div>
        </div>
      ) : (
        <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', padding: '0 84px', gap: 24}}>
          <div style={{flex: 1.08, display: 'flex', flexDirection: 'column', alignItems: 'flex-start'}}>{text}</div>
          <div style={{flex: 0.92, display: 'flex', justifyContent: 'center'}}>{phone}</div>
        </div>
      )}
    </AbsoluteFill>
  );
};

const ProductAI: React.FC<{lang: Lang}> = ({lang}) => {
  const s = useStage();
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const align = s.p ? ('center' as const) : ('left' as const);
  const cardS = spring({frame: frame - 6, fps, config: {damping: 15, stiffness: 130, mass: 0.7}});
  const userS = spring({frame: frame - 14, fps, config: {damping: 13, stiffness: 210, mass: 0.55}});
  const aiS = spring({frame: frame - 30, fps, config: {damping: 14, stiffness: 190, mass: 0.6}});
  const typing = frame < 40;
  const chat = (
    <div
      style={{
        width: s.f(430, 610),
        borderRadius: s.f(28, 24),
        background: 'rgba(250,252,250,.95)',
        boxShadow: '0 44px 90px rgba(0,0,0,.5)',
        padding: s.f(22, 18),
        fontFamily: FONT,
        transform: `translateY(${interpolate(cardS, [0, 1], [70, 0])}px) scale(${interpolate(cardS, [0, 1], [0.9, 1])})`,
        opacity: cardS,
        boxSizing: 'border-box',
      }}
    >
      <div style={{display: 'flex', alignItems: 'center', gap: s.f(10, 9)}}>
        <Img src={logo} style={{width: s.f(34, 30), height: s.f(34, 30), objectFit: 'contain'}} />
        <div style={{fontSize: s.f(22, 20), fontWeight: 900, color: C.ink}}>AI Ustoz</div>
        <div
          style={{
            marginLeft: 'auto',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            fontSize: s.f(15, 14),
            fontWeight: 800,
            color: C.green,
          }}
        >
          <span style={{width: 8, height: 8, borderRadius: 99, background: C.green, display: 'inline-block'}} />
          {L(lang, 'onlayn', 'online')}
        </div>
      </div>
      <div style={{marginTop: s.f(14, 12), display: 'flex', justifyContent: 'flex-end'}}>
        <div
          style={{
            maxWidth: '86%',
            borderRadius: s.f(18, 16),
            borderBottomRightRadius: 6,
            background: C.teal,
            color: '#fff',
            padding: `${s.f(12, 10)}px ${s.f(16, 13)}px`,
            fontSize: s.f(22, 19),
            fontWeight: 700,
            lineHeight: 1.3,
            transform: `scale(${userS})`,
            transformOrigin: 'right bottom',
            opacity: userS,
          }}
        >
          {L(lang, 'KIIP-4 ga 3 kunda tayyorlanaman. Reja?', '3 days until KIIP-4. Give me a plan.')}
        </div>
      </div>
      <div style={{marginTop: s.f(12, 10), display: 'flex', justifyContent: 'flex-start'}}>
        <div
          style={{
            maxWidth: '90%',
            borderRadius: s.f(18, 16),
            borderBottomLeftRadius: 6,
            background: '#E7F2EE',
            color: C.ink,
            padding: `${s.f(12, 10)}px ${s.f(16, 13)}px`,
            fontSize: s.f(22, 19),
            fontWeight: 700,
            lineHeight: 1.35,
            opacity: Math.min(1, aiS + 0.12),
            transform: `scale(${interpolate(aiS, [0, 1], [0.85, 1])})`,
            transformOrigin: 'left bottom',
          }}
        >
          {typing ? (
            <span style={{display: 'inline-flex', gap: s.f(6, 5), alignItems: 'center', height: s.f(28, 24)}}>
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  style={{
                    width: s.f(9, 8),
                    height: s.f(9, 8),
                    borderRadius: 99,
                    background: C.turq,
                    display: 'inline-block',
                    opacity: 0.35 + 0.65 * Math.abs(Math.sin(frame / 4 - i * 0.8)),
                  }}
                />
              ))}
            </span>
          ) : (
            L(
              lang,
              'Tayyor! 1-kun: 20 yangi so‘z. 2-kun: tinglash. 3-kun: mock sinov.',
              'Done! Day 1: 20 new words. Day 2: listening. Day 3: mock exam.',
            )
          )}
        </div>
      </div>
    </div>
  );
  return (
    <AbsoluteFill style={{background: '#061818', overflow: 'hidden', fontFamily: FONT}}>
      <ClipBg src="iqra-clip6-phone-cafe-16x9.mp4" startFrom={0} z0={1.05} z1={1.15} dur={102} pos="62% 50%" />
      <AbsoluteFill
        style={{
          background: s.p
            ? 'linear-gradient(180deg, rgba(4,20,22,.86) 0%, rgba(4,20,22,.5) 28%, rgba(4,20,22,.82) 58%, rgba(4,20,22,.97) 100%)'
            : 'linear-gradient(96deg, rgba(4,20,22,.95) 0%, rgba(4,20,22,.82) 40%, rgba(4,20,22,.25) 72%, rgba(4,20,22,.55) 100%)',
        }}
      />
      <StepDots idx={1} />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: s.p ? 'column' : 'row',
          alignItems: s.p ? 'center' : 'center',
          justifyContent: s.p ? 'center' : 'space-between',
          gap: s.f(0, 26),
          padding: s.p ? `${s.f(0, 94)}px ${s.f(0, 40)}px ${s.f(0, 50)}px` : '0 84px',
        }}
      >
        <div style={{display: 'flex', flexDirection: 'column', alignItems: s.p ? 'center' : 'flex-start', maxWidth: s.f(620, 640)}}>
          <div style={{opacity: Math.min(1, frame / 5)}}>
            <Pill color={C.gold} size={s.f(21, 18)}>
              24/7 · AI USTOZ
            </Pill>
          </div>
          <div style={{marginTop: s.f(12, 12)}}>
            <Words text="AI USTOZ" at={3} size={s.f(126, 94)} stagger={4} align={align} color="#fff" shadow="0 18px 44px rgba(0,0,0,.6)" />
          </div>
          <div style={{marginTop: s.f(12, 10)}}>
            <Words
              text={L(lang, 'Har savol — bir zumda javob.', 'Any question — an instant answer.')}
              at={12}
              size={s.f(44, 34)}
              weight={800}
              stagger={2}
              align={align}
              color={C.mint}
              shadow="0 10px 28px rgba(0,0,0,.65)"
            />
          </div>
          <div style={{marginTop: s.f(12, 10)}}>
            <Words
              text={L(lang, 'Reja tuzadi · tushuntiradi · mashq beradi.', 'Plans · explains · quizzes.')}
              at={18}
              size={s.f(27, 24)}
              weight={700}
              stagger={1.2}
              align={align}
              color="rgba(255,255,255,.8)"
            />
          </div>
        </div>
        {chat}
      </div>
    </AbsoluteFill>
  );
};

const ProductSpeaking: React.FC<{lang: Lang}> = ({lang}) => {
  const s = useStage();
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const align = s.p ? ('center' as const) : ('left' as const);
  const cardS = spring({frame: frame - 4, fps, config: {damping: 15, stiffness: 110, mass: 0.8}});
  const scan = interpolate(frame, [16, 56], [0, 100], clamp);
  const legend = [
    {t: L(lang, 'Aniq', 'accurate'), c: C.green},
    {t: L(lang, 'Sekin', 'slow'), c: C.amber},
    {t: L(lang, 'Pauza', 'pause'), c: C.red},
  ];
  const card = (
    <div
      style={{
        position: 'relative',
        width: s.f(398, 560),
        transform: `perspective(1600px) rotateY(${interpolate(cardS, [0, 1], [-14, 0])}deg) rotateZ(${interpolate(cardS, [0, 1], [-3, -1])}deg) translateY(${interpolate(cardS, [0, 1], [70, 0])}px) scale(${interpolate(cardS, [0, 1], [0.86, 1])})`,
      }}
    >
      <div
        style={{
          position: 'relative',
          borderRadius: s.f(26, 22),
          overflow: 'hidden',
          boxShadow: '0 46px 90px rgba(30,55,50,.3), 0 0 0 1px rgba(20,60,58,.08)',
          background: '#fff',
        }}
      >
        <ShotCrop
          src="shots/speaking-analyzer-desktop.png"
          srcW={1440}
          srcH={900}
          region={{x: 466, y: 128, w: 510, h: 648}}
          width={s.f(398, 560)}
        />
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: `${scan}%`,
            height: s.f(70, 90),
            background: 'linear-gradient(180deg, transparent, rgba(47,179,170,.2), transparent)',
            opacity: frame < 58 ? 1 : 0,
            pointerEvents: 'none',
          }}
        />
      </div>
    </div>
  );
  const text = (
    <>
      <div style={{opacity: Math.min(1, frame / 5)}}>
        <Pill color={C.teal} size={s.f(20, 18)} ink>
          {L(lang, 'AI GAPIRISH TAHLILI', 'AI SPEAKING ANALYSIS')}
        </Pill>
      </div>
      <div style={{marginTop: s.f(14, 12)}}>
        <Words
          text={L(lang, 'HAR SO‘Z.\nHAR PAUZA.', 'EVERY WORD.\nEVERY PAUSE.')}
          at={3}
          size={s.f(88, 62)}
          stagger={3}
          align={align}
          color={C.ink}
        />
      </div>
      <div style={{marginTop: s.f(14, 12)}}>
        <Words
          text={L(
            lang,
            'Nutqingiz so‘zma-so‘z rangda: aniq, sekin, pauza.',
            'Your speech, colour-coded word by word: accurate, slow, pause.',
          )}
          at={12}
          size={s.f(30, 25)}
          weight={700}
          stagger={1.2}
          align={align}
          maxWidth={s.f(520, 620)}
          color={C.ink2}
        />
      </div>
      <div style={{marginTop: s.f(22, 18), display: 'flex', gap: s.f(10, 9), flexWrap: 'wrap', justifyContent: s.p ? 'center' : 'flex-start'}}>
        {legend.map((l, i) => {
          const c = spring({frame: frame - 22 - i * 5, fps, config: {damping: 12, stiffness: 220, mass: 0.55}});
          return (
            <span
              key={l.t}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: s.f(8, 7),
                borderRadius: 999,
                background: '#FFFFFF',
                border: `1.5px solid ${l.c}55`,
                padding: `${s.f(9, 8)}px ${s.f(18, 15)}px`,
                fontSize: s.f(24, 21),
                fontWeight: 800,
                color: C.ink,
                fontFamily: FONT,
                transform: `scale(${c})`,
                opacity: c,
                boxShadow: '0 8px 20px rgba(30,55,50,.08)',
              }}
            >
              <span style={{width: s.f(12, 11), height: s.f(12, 11), borderRadius: 99, background: l.c, display: 'inline-block'}} />
              {l.t}
            </span>
          );
        })}
      </div>
    </>
  );
  return (
    <AbsoluteFill
      style={{
        background: 'radial-gradient(120% 120% at 18% 12%, #FFFDF8 0%, #FBF6EC 48%, #F1E7D2 100%)',
        overflow: 'hidden',
        fontFamily: FONT,
      }}
    >
      <div style={{position: 'absolute', right: s.f(-170, -200), top: s.f(-170, -220)}}>
        <Girih size={s.u * (s.p ? 520 : 760)} frame={-frame * 1.0} color={C.gold} opacity={0.22} />
      </div>
      <div
        style={{
          position: 'absolute',
          left: s.f(-120, -100),
          bottom: s.f(-180, -160),
          width: s.u * (s.p ? 420 : 520),
          height: s.u * (s.p ? 420 : 520),
          borderRadius: '50%',
          background: C.turq,
          opacity: 0.14,
          filter: 'blur(120px)',
        }}
      />
      <StepDots idx={2} ink />
      {s.p ? (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: `${s.f(0, 80)}px ${s.f(0, 36)}px ${s.f(0, 40)}px`,
          }}
        >
          <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center'}}>{text}</div>
          <div style={{marginTop: s.f(0, 30)}}>{card}</div>
        </div>
      ) : (
        <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', padding: '0 84px', gap: 44}}>
          <div style={{flex: 1.05, display: 'flex', flexDirection: 'column', alignItems: 'flex-start'}}>{text}</div>
          <div style={{flex: 0.95, display: 'flex', justifyContent: 'center'}}>{card}</div>
        </div>
      )}
    </AbsoluteFill>
  );
};

const ProductExam: React.FC<{lang: Lang}> = ({lang}) => {
  const s = useStage();
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const align = s.p ? ('center' as const) : ('left' as const);
  const cardS = spring({frame: frame - 5, fps, config: {damping: 15, stiffness: 110, mass: 0.8}});
  const badgeS = spring({frame: frame - 26, fps, config: {damping: 11, stiffness: 220, mass: 0.55}});
  const card = (
    <div
      style={{
        position: 'relative',
        transform: `perspective(1600px) rotateY(${interpolate(cardS, [0, 1], [14, 0])}deg) rotateZ(${interpolate(cardS, [0, 1], [2.4, 0.8])}deg) translateY(${interpolate(cardS, [0, 1], [70, 0])}px) scale(${interpolate(cardS, [0, 1], [0.86, 1])})`,
      }}
    >
      <BrowserCard
        src="shots/sinov-desktop.png"
        srcW={1440}
        srcH={900}
        region={{x: 290, y: 0, w: 1120, h: 510}}
        width={s.f(540, 620)}
      />
      <div
        style={{
          position: 'absolute',
          right: s.f(-30, -18),
          top: s.f(-34, -24),
          width: s.f(128, 104),
          height: s.f(128, 104),
          borderRadius: '50%',
          background: `radial-gradient(circle at 35% 30%, #FFE7A8 0%, ${C.gold} 60%, #B8842A 100%)`,
          boxShadow: '0 20px 40px rgba(0,0,0,.5)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#2B1E05',
          fontFamily: FONT,
          fontWeight: 900,
          transform: `scale(${badgeS}) rotate(8deg)`,
        }}
      >
        <div style={{fontSize: s.f(44, 36), lineHeight: 1}}>100</div>
        <div style={{fontSize: s.f(15, 13), letterSpacing: '0.1em'}}>{L(lang, 'BALL', 'POINTS')}</div>
      </div>
    </div>
  );
  const chips = lang === 'uz' ? ['Umumiy koreys tili', 'KIIP', 'TOPIK I', 'TOPIK II'] : ['Everyday Korean', 'KIIP', 'TOPIK I', 'TOPIK II'];
  const text = (
    <>
      <div style={{opacity: Math.min(1, frame / 5)}}>
        <Pill color={C.gold} size={s.f(20, 18)}>
          {L(lang, 'SINOVLAR · KIIP · TOPIK', 'EXAMS · KIIP · TOPIK')}
        </Pill>
      </div>
      <div style={{marginTop: s.f(10, 6)}}>
        <Words text="KIIP" at={2} size={s.f(148, 98)} stagger={4} align={align} color="#fff" shadow="0 16px 40px rgba(0,0,0,.55)" lineHeight={0.96} />
      </div>
      <div style={{marginTop: s.f(0, 0)}}>
        <Words
          text="TOPIK"
          at={6}
          size={s.f(148, 98)}
          stagger={4}
          align={align}
          gradient={`linear-gradient(180deg, #FFF4D4 0%, ${C.gold} 100%)`}
          shadow="0 14px 38px rgba(0,0,0,.55)"
          lineHeight={0.96}
        />
      </div>
      <div style={{marginTop: s.f(16, 12)}}>
        <Words
          text={L(lang, '100 ballik sinovlar. AI zaif joyingizni ko‘rsatadi.', '100-point mock exams. AI shows your weak spot.')}
          at={14}
          size={s.f(30, 26)}
          weight={700}
          stagger={1.2}
          align={align}
          maxWidth={s.f(540, 620)}
          color={C.mint}
        />
      </div>
      <div style={{marginTop: s.f(16, 14), display: 'flex', gap: s.f(9, 8), flexWrap: 'wrap', justifyContent: s.p ? 'center' : 'flex-start'}}>
        {chips.map((t, i) => {
          const c = spring({frame: frame - 20 - i * 3, fps, config: {damping: 13, stiffness: 200, mass: 0.55}});
          return (
            <span
              key={t}
              style={{
                borderRadius: 999,
                border: '1px solid rgba(255,255,255,.24)',
                background: 'rgba(255,255,255,.09)',
                color: '#fff',
                padding: `${s.f(8, 7)}px ${s.f(16, 14)}px`,
                fontSize: s.f(21, 19),
                fontWeight: 800,
                fontFamily: FONT,
                opacity: c,
                transform: `scale(${c})`,
              }}
            >
              {t}
            </span>
          );
        })}
      </div>
    </>
  );
  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(120% 130% at ${s.p ? '60%' : '82%'} 12%, #6A531C 0%, #14403F 42%, #071919 100%)`,
        overflow: 'hidden',
        fontFamily: FONT,
      }}
    >
      <div style={{position: 'absolute', left: s.f(-160, -120), bottom: s.f(-220, -180)}}>
        <Girih size={s.u * (s.p ? 520 : 700)} frame={frame * 0.9} color={C.gold} opacity={0.14} />
      </div>
      <StepDots idx={3} />
      {s.p ? (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: `${s.f(0, 84)}px ${s.f(0, 36)}px ${s.f(0, 40)}px`,
          }}
        >
          <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center'}}>{text}</div>
          <div style={{marginTop: s.f(0, 34)}}>{card}</div>
        </div>
      ) : (
        <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', padding: '0 84px', gap: 30}}>
          <div style={{flex: 1.02, display: 'flex', flexDirection: 'column', alignItems: 'flex-start'}}>{text}</div>
          <div style={{flex: 0.98, display: 'flex', justifyContent: 'center'}}>{card}</div>
        </div>
      )}
    </AbsoluteFill>
  );
};

const ProductAudio: React.FC<{lang: Lang}> = ({lang}) => {
  const s = useStage();
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const align = s.p ? ('center' as const) : ('left' as const);
  const cardS = spring({frame: frame - 4, fps, config: {damping: 15, stiffness: 110, mass: 0.8}});
  const pb = interpolate(frame, [12, 80], [0.58, 0.74], clamp);
  const bars = Array.from({length: s.p ? 26 : 44});
  const card = (
    <div
      style={{
        position: 'relative',
        transform: `perspective(1600px) rotateY(${interpolate(cardS, [0, 1], [-12, 0])}deg) rotateZ(${interpolate(cardS, [0, 1], [-2.2, -0.7])}deg) translateY(${interpolate(cardS, [0, 1], [70, 0])}px) scale(${interpolate(cardS, [0, 1], [0.86, 1])})`,
      }}
    >
      <BrowserCard
        src="shots/audio-studio-desktop.png"
        srcW={1440}
        srcH={900}
        region={{x: 570, y: 60, w: 710, h: 640}}
        width={s.f(490, 600)}
      />
    </div>
  );
  const text = (
    <>
      <div style={{opacity: Math.min(1, frame / 5)}}>
        <Pill color={C.mint} size={s.f(20, 18)}>
          {L(lang, 'OVOZLI DARSLAR · AUDIO', 'AUDIO LESSONS · AUDIO')}
        </Pill>
      </div>
      <div style={{marginTop: s.f(12, 10)}}>
        <Words
          text={L(lang, 'QULOQ BILAN\nO‘RGANING.', 'LEARN WITH\nYOUR EARS.')}
          at={3}
          size={s.f(84, 62)}
          stagger={3}
          align={align}
          color="#fff"
          shadow="0 16px 40px rgba(0,0,0,.55)"
        />
      </div>
      <div style={{marginTop: s.f(12, 10)}}>
        <Words
          text={L(lang, 'Qulflangan ekranda ham yangraydi. 3 daqiqalik darslar.', 'Plays on your lock screen. 3-minute lessons.')}
          at={12}
          size={s.f(29, 25)}
          weight={700}
          stagger={1.2}
          align={align}
          maxWidth={s.f(540, 620)}
          color={C.mint}
        />
      </div>
      <div
        style={{
          marginTop: s.f(22, 16),
          display: 'flex',
          alignItems: 'center',
          gap: s.f(14, 12),
          borderRadius: 999,
          background: 'rgba(255,255,255,.1)',
          border: '1px solid rgba(255,255,255,.2)',
          padding: `${s.f(10, 9)}px ${s.f(18, 14)}px`,
          width: s.p ? '100%' : undefined,
          maxWidth: s.f(440, 600),
          boxSizing: 'border-box',
        }}
      >
        <div
          style={{
            width: s.f(46, 40),
            height: s.f(46, 40),
            borderRadius: '50%',
            background: C.turq,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <div
            style={{
              width: 0,
              height: 0,
              borderTop: `${s.f(9, 8)}px solid transparent`,
              borderBottom: `${s.f(9, 8)}px solid transparent`,
              borderLeft: `${s.f(15, 13)}px solid #fff`,
              marginLeft: s.f(4, 3),
            }}
          />
        </div>
        <div style={{flex: 1, minWidth: 0}}>
          <div style={{height: s.f(8, 7), borderRadius: 999, background: 'rgba(255,255,255,.16)', overflow: 'hidden'}}>
            <div style={{width: `${pb * 100}%`, height: '100%', borderRadius: 999, background: C.gold}} />
          </div>
          <div style={{marginTop: s.f(6, 5), fontSize: s.f(17, 15), fontWeight: 800, color: 'rgba(255,255,255,.75)', letterSpacing: '0.04em', fontFamily: FONT}}>
            2/4 · 01:12 / 02:04 · 1.0×
          </div>
        </div>
      </div>
    </>
  );
  return (
    <AbsoluteFill
      style={{
        background: 'radial-gradient(120% 130% at 24% 22%, #16595A 0%, #0A2A2A 48%, #051616 100%)',
        overflow: 'hidden',
        fontFamily: FONT,
      }}
    >
      {/* animated equalizer floor */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: s.f(210, 250),
          display: 'flex',
          alignItems: 'flex-end',
          gap: s.f(4, 4),
          padding: `0 ${s.f(0, 0)}px`,
          opacity: 0.34,
        }}
      >
        {bars.map((_, i) => {
          const h = 0.14 + 0.86 * Math.abs(Math.sin(frame / 7 + i * 0.55) * Math.cos(frame / 13 + i * 0.31));
          return (
            <div
              key={i}
              style={{
                flex: 1,
                height: `${h * 100}%`,
                background: i % 6 === 0 ? C.gold : C.turq,
                borderRadius: 999,
                transformOrigin: 'bottom',
              }}
            />
          );
        })}
      </div>
      <StepDots idx={4} />
      {s.p ? (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: `${s.f(0, 80)}px ${s.f(0, 36)}px ${s.f(0, 120)}px`,
          }}
        >
          <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center'}}>{text}</div>
          <div style={{marginTop: s.f(0, 30)}}>{card}</div>
        </div>
      ) : (
        <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', padding: '0 84px', gap: 34}}>
          <div style={{flex: 1.05, display: 'flex', flexDirection: 'column', alignItems: 'flex-start'}}>{text}</div>
          <div style={{flex: 0.95, display: 'flex', justifyContent: 'center'}}>{card}</div>
        </div>
      )}
    </AbsoluteFill>
  );
};

const ProductCommunity: React.FC<{lang: Lang}> = ({lang}) => {
  const s = useStage();
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const align = s.p ? ('center' as const) : ('left' as const);
  const phs = spring({frame: frame - 3, fps, config: {damping: 15, stiffness: 110, mass: 0.8}});
  const bob = Math.sin(frame / 14) * 7 * s.u;
  const avatars = [
    {ch: '미', x: 6, y: 14, d: 78, c: '#2FB3AA'},
    {ch: '자', x: 87, y: 10, d: 66, c: '#F0C25B'},
    {ch: '알', x: 10, y: 74, d: 60, c: '#7C9CF0'},
    {ch: 'Z', x: 86, y: 72, d: 74, c: '#E88C6A'},
    {ch: 'A', x: 79, y: 42, d: 50, c: '#9FE3DA'},
    {ch: '김', x: 17, y: 44, d: 54, c: '#D2554D'},
  ];
  const phone = (
    <div
      style={{
        position: 'relative',
        transform: `perspective(1600px) rotateY(${interpolate(phs, [0, 1], [-18, 0])}deg) rotateZ(${interpolate(phs, [0, 1], [-4, -1.6])}deg) translateY(${interpolate(phs, [0, 1], [80, 0])}px) scale(${interpolate(phs, [0, 1], [0.82, 1])})`,
      }}
    >
      <Phone
        src={lang === 'uz' ? 'shots/jamoa-uz-mobile.png' : 'shots/jamoa-en-mobile.png'}
        srcW={780}
        srcH={1688}
        region={{x: 0, y: 0, w: 780, h: 1006}}
        screenW={s.f(250, 272)}
        glow="rgba(47,179,170,.4)"
      />
    </div>
  );
  const text = (
    <>
      <div style={{opacity: Math.min(1, frame / 5)}}>
        <Pill color={C.mint} size={s.f(20, 18)}>
          {L(lang, 'JAMOA · COMMUNITY', 'COMMUNITY · JAMOA')}
        </Pill>
      </div>
      <div style={{marginTop: s.f(12, 10)}}>
        <Words
          text={L(lang, 'BIRGA\nO‘RGANAMIZ.', 'LEARN\nTOGETHER.')}
          at={3}
          size={s.f(92, 66)}
          stagger={3}
          align={align}
          color="#fff"
          shadow="0 16px 40px rgba(0,0,0,.55)"
        />
      </div>
      <div style={{marginTop: s.f(12, 10)}}>
        <Words
          text={L(lang, 'Do‘stlar, seriyalar va haftalik liderlar jadvali.', 'Friends, streaks and the weekly leaderboard.')}
          at={12}
          size={s.f(29, 25)}
          weight={700}
          stagger={1.2}
          align={align}
          maxWidth={s.f(540, 620)}
          color={C.mint}
        />
      </div>
      <div style={{marginTop: s.f(18, 14), display: 'flex', gap: s.f(9, 8), flexWrap: 'wrap', justifyContent: s.p ? 'center' : 'flex-start'}}>
        {(lang === 'uz' ? ['Do‘stlar', 'Seriya', 'Liderlar'] : ['Friends', 'Streaks', 'Leaderboard']).map((t, i) => {
          const c = spring({frame: frame - 20 - i * 4, fps, config: {damping: 13, stiffness: 200, mass: 0.55}});
          return (
            <span
              key={t}
              style={{
                borderRadius: 999,
                border: '1px solid rgba(255,255,255,.24)',
                background: 'rgba(255,255,255,.09)',
                color: '#fff',
                padding: `${s.f(8, 7)}px ${s.f(16, 14)}px`,
                fontSize: s.f(21, 19),
                fontWeight: 800,
                fontFamily: FONT,
                opacity: c,
                transform: `scale(${c})`,
              }}
            >
              {t}
            </span>
          );
        })}
      </div>
    </>
  );
  return (
    <AbsoluteFill
      style={{
        background: 'radial-gradient(120% 130% at 78% 30%, #17605E 0%, #0B2C2C 46%, #061919 100%)',
        overflow: 'hidden',
        fontFamily: FONT,
      }}
    >
      {avatars.map((a, i) => (
        <div
          key={a.ch + i}
          style={{
            position: 'absolute',
            left: `${a.x}%`,
            top: `${a.y}%`,
            width: s.u * a.d,
            height: s.u * a.d,
            borderRadius: '50%',
            background: a.c,
            opacity: 0.34,
            filter: 'blur(0.6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#fff',
            fontWeight: 900,
            fontSize: s.u * a.d * 0.42,
            transform: `translateY(${Math.sin(frame / 13 + i * 1.3) * 10 * s.u}px)`,
            boxShadow: `0 0 ${a.d * 0.6}px ${a.c}66`,
          }}
        >
          {a.ch}
        </div>
      ))}
      <div style={{position: 'absolute', right: s.f(-140, -140), bottom: s.f(-200, -200)}}>
        <Girih size={s.u * (s.p ? 480 : 660)} frame={-frame} color={C.gold} opacity={0.13} />
      </div>
      <StepDots idx={5} />
      {s.p ? (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: `${s.f(0, 84)}px ${s.f(0, 36)}px ${s.f(0, 44)}px`,
          }}
        >
          <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center'}}>{text}</div>
          <div style={{marginTop: s.f(0, 30), transform: `translateY(${bob}px)`}}>{phone}</div>
        </div>
      ) : (
        <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', padding: '0 84px', gap: 30}}>
          <div style={{flex: 1.05, display: 'flex', flexDirection: 'column', alignItems: 'flex-start'}}>{text}</div>
          <div style={{flex: 0.95, display: 'flex', justifyContent: 'center'}}>{phone}</div>
        </div>
      )}
    </AbsoluteFill>
  );
};

/* ─────────────────────── Beat 4 · PROOF (1080–1440) ─────────────────────── */

const ProofCert: React.FC<{lang: Lang}> = ({lang}) => {
  const s = useStage();
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const align = s.p ? ('center' as const) : ('left' as const);
  const phs = spring({frame: frame - 3, fps, config: {damping: 15, stiffness: 110, mass: 0.8}});
  const badgeS = spring({frame: frame - 58, fps, config: {damping: 11, stiffness: 220, mass: 0.55}});
  // wide certificate plaque (desktop/tablet-proportioned CertificateCard capture, 1520×1286)
  const cardW = s.f(520, 636);
  const cardH = cardW * (1286 / 1520);
  const pad = s.f(9, 10);
  const certRad = (cardW * 26) / 760;
  const scanTop = interpolate(frame, [16, 56], [54.5, 77.5], clamp);
  const scanOp = interpolate(frame, [14, 18, 52, 58], [0, 1, 1, 0], clamp);
  const checks =
    lang === 'uz'
      ? ['KIIP va TOPIK sertifikatlari', 'Jonli QR tekshiruv']
      : ['KIIP & TOPIK certificates', 'Live QR verification'];
  const card = (
    <div
      style={{
        position: 'relative',
        transform: `perspective(1700px) rotateY(${interpolate(phs, [0, 1], [14, 0])}deg) rotateZ(${interpolate(phs, [0, 1], [3, 0.9])}deg) translateY(${interpolate(phs, [0, 1], [70, 0])}px) scale(${interpolate(phs, [0, 1], [0.86, 1])})`,
      }}
    >
      <div
        style={{
          position: 'absolute',
          inset: '-12%',
          borderRadius: '50%',
          background: `radial-gradient(50% 50% at 50% 50%, ${C.gold}55 0%, transparent 70%)`,
          filter: 'blur(32px)',
        }}
      />
      <div
        style={{
          position: 'relative',
          width: cardW + pad * 2,
          height: cardH + pad * 2,
          padding: pad,
          boxSizing: 'content-box',
          borderRadius: certRad + pad,
          background: 'linear-gradient(158deg, #FFFEFB 0%, #FFFBF2 52%, #F8EFDC 100%)',
          boxShadow: `0 ${cardH * 0.09}px ${cardH * 0.18}px rgba(74,52,12,.2), 0 ${cardH * 0.02}px ${cardH * 0.045}px rgba(74,52,12,.1), 0 0 0 1px rgba(201,162,39,.45), inset 0 0 0 1px rgba(255,255,255,.85), 0 0 ${cardW * 0.5}px rgba(240,194,91,.32)`,
        }}
      >
        <div
          style={{
            position: 'relative',
            width: cardW,
            height: cardH,
            borderRadius: certRad,
            overflow: 'hidden',
            background: '#FFFBF2',
          }}
        >
          <Img
            src={staticFile('shots/cert-wide-desktop.png')}
            style={{width: '100%', height: '100%', display: 'block', objectFit: 'cover'}}
          />
          <div
            style={{
              position: 'absolute',
              left: '4.4%',
              width: '30.2%',
              top: `${scanTop}%`,
              height: s.f(42, 44),
              background:
                'linear-gradient(180deg, transparent, rgba(47,179,170,.45), rgba(47,179,170,.92), rgba(47,179,170,.45), transparent)',
              borderRadius: 8,
              opacity: scanOp,
              boxShadow: '0 0 28px rgba(47,179,170,.8)',
            }}
          />
        </div>
      </div>
      <div
        style={{
          position: 'absolute',
          ...(s.p ? {left: '50%'} : {right: s.f(-18, 0)}),
          bottom: s.f(-20, -18),
          transform: `${s.p ? 'translateX(-50%) ' : ''}scale(${badgeS}) rotate(-3deg)`,
          transformOrigin: s.p ? 'center bottom' : 'right bottom',
          display: 'flex',
          alignItems: 'center',
          gap: s.f(8, 7),
          borderRadius: 999,
          background: C.green,
          color: '#fff',
          padding: `${s.f(10, 9)}px ${s.f(18, 15)}px`,
          fontSize: s.f(23, 20),
          fontWeight: 900,
          fontFamily: FONT,
          boxShadow: '0 16px 36px rgba(40,60,30,.28)',
          whiteSpace: 'nowrap',
        }}
      >
        ✓ {L(lang, 'Tasdiqlandi', 'Verified')}
      </div>
    </div>
  );
  const text = (
    <>
      <div style={{opacity: Math.min(1, frame / 5)}}>
        <Pill color={C.teal} size={s.f(20, 18)} ink>
          {L(lang, 'ISHONCH · SERTIFIKAT', 'TRUST · CERTIFICATE')}
        </Pill>
      </div>
      <div style={{marginTop: s.f(14, 12)}}>
        <Words
          text={L(lang, 'JONLI QR-SERTIFIKAT', 'LIVE QR CERTIFICATE')}
          at={3}
          size={s.f(72, 54)}
          stagger={4}
          align={align}
          maxWidth={s.f(600, 640)}
          color={C.ink}
        />
      </div>
      <div style={{marginTop: s.f(14, 12)}}>
        <Words
          text={L(
            lang,
            'Kamerani QR-kodga tuting — natija bir zumda tasdiqlanadi.',
            'Point a camera at the QR — verified live, instantly.',
          )}
          at={12}
          size={s.f(30, 25)}
          weight={700}
          stagger={1.2}
          align={align}
          maxWidth={s.f(520, 620)}
          color={C.ink2}
        />
      </div>
      <div style={{marginTop: s.f(22, 18), display: 'flex', flexDirection: 'column', gap: s.f(12, 10), alignItems: s.p ? 'center' : 'flex-start'}}>
        {checks.map((t, i) => {
          const c = spring({frame: frame - 20 - i * 10, fps, config: {damping: 13, stiffness: 200, mass: 0.55}});
          return (
            <div
              key={t}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: s.f(10, 9),
                opacity: c,
                transform: `translateX(${(1 - c) * -20}px)`,
                fontFamily: FONT,
              }}
            >
              <span
                style={{
                  width: s.f(30, 27),
                  height: s.f(30, 27),
                  borderRadius: '50%',
                  background: C.green,
                  color: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: s.f(18, 16),
                  fontWeight: 900,
                  flexShrink: 0,
                }}
              >
                ✓
              </span>
              <span style={{fontSize: s.f(26, 23), fontWeight: 800, color: C.ink}}>{t}</span>
            </div>
          );
        })}
      </div>
    </>
  );
  return (
    <AbsoluteFill
      style={{
        background: 'radial-gradient(120% 120% at 22% 14%, #FFFBF2 0%, #F7EDDA 54%, #E9DBC0 100%)',
        overflow: 'hidden',
        fontFamily: FONT,
      }}
    >
      <div style={{position: 'absolute', right: s.f(-150, -180), bottom: s.f(-200, -220)}}>
        <Girih size={s.u * (s.p ? 540 : 760)} frame={frame * 0.9} color={C.gold} opacity={0.3} />
      </div>
      <div style={{position: 'absolute', left: s.f(-100, -120), top: s.f(-160, -160)}}>
        <Girih size={s.u * (s.p ? 380 : 520)} frame={-frame * 0.8} color={C.teal} opacity={0.12} />
      </div>
      {s.p ? (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: `${s.f(0, 56)}px ${s.f(0, 36)}px ${s.f(0, 30)}px`,
          }}
        >
          <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center'}}>{text}</div>
          <div style={{marginTop: s.f(0, 24)}}>{card}</div>
        </div>
      ) : (
        <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', padding: '0 64px', gap: 32}}>
          <div style={{flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'flex-start'}}>{text}</div>
          <div style={{flex: '0 0 auto', display: 'flex', justifyContent: 'center'}}>{card}</div>
        </div>
      )}
    </AbsoluteFill>
  );
};

const ProofMemory: React.FC<{lang: Lang}> = ({lang}) => {
  const s = useStage();
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const align = s.p ? ('center' as const) : ('left' as const);
  const cardS = spring({frame: frame - 4, fps, config: {damping: 15, stiffness: 110, mass: 0.8}});
  const fill = interpolate(frame, [14, 54], [0, 1], clamp);
  const chips = lang === 'uz' ? ['So‘zlar', 'Xatolar', 'Natijalar'] : ['Words', 'Mistakes', 'Results'];
  const card = (
    <div
      style={{
        position: 'relative',
        transform: `perspective(1700px) rotateY(${interpolate(cardS, [0, 1], [-14, 0])}deg) rotateZ(${interpolate(cardS, [0, 1], [-2.4, -0.8])}deg) translateY(${interpolate(cardS, [0, 1], [70, 0])}px) scale(${interpolate(cardS, [0, 1], [0.86, 1])})`,
      }}
    >
      <BrowserCard
        src="shots/natija-achievements-desktop.png"
        srcW={1440}
        srcH={900}
        region={{x: 285, y: 0, w: 1155, h: 900}}
        width={s.f(540, 620)}
      />
    </div>
  );
  const text = (
    <>
      <div style={{opacity: Math.min(1, frame / 5)}}>
        <Pill color={C.gold} size={s.f(20, 18)}>
          {L(lang, 'XOTIRA · 1 GB', 'MEMORY · 1 GB')}
        </Pill>
      </div>
      <div style={{marginTop: s.f(6, 8)}}>
        <Words
          text="1 GB"
          at={2}
          size={s.f(124, 96)}
          stagger={0}
          align={align}
          gradient={`linear-gradient(180deg, #FFF4D4 0%, ${C.gold} 100%)`}
          shadow="0 14px 36px rgba(0,0,0,.5)"
          lineHeight={0.95}
        />
      </div>
      <div style={{marginTop: s.f(0, 0)}}>
        <Words
          text={L(lang, 'SHAXSIY XOTIRA', 'OF PERSONAL MEMORY')}
          at={6}
          size={s.f(62, 58)}
          stagger={3}
          align={align}
          maxWidth={s.f(560, 640)}
          color="#fff"
          shadow="0 12px 30px rgba(0,0,0,.5)"
          lineHeight={1.02}
        />
      </div>
      <div style={{marginTop: s.f(14, 12)}}>
        <Words
          text={L(
            lang,
            'So‘zlaringiz, xatolaringiz va natijalaringiz — hammasi eslab qolinadi.',
            'Your words, your mistakes, your results — all remembered.',
          )}
          at={14}
          size={s.f(28, 24)}
          weight={700}
          stagger={1.2}
          align={align}
          maxWidth={s.f(520, 620)}
          color={C.mint}
        />
      </div>
      <div style={{marginTop: s.f(20, 16), width: '100%', maxWidth: s.f(500, 600)}}>
        <div style={{display: 'flex', justifyContent: 'space-between', fontSize: s.f(19, 17), fontWeight: 800, color: 'rgba(255,255,255,.8)', fontFamily: FONT, marginBottom: s.f(8, 6)}}>
          <span>{L(lang, 'Shaxsiy xotira', 'Personal memory')}</span>
          <span>{Math.round(fill * 100)}%</span>
        </div>
        <div style={{height: s.f(13, 11), borderRadius: 999, background: 'rgba(255,255,255,.14)', overflow: 'hidden'}}>
          <div
            style={{
              width: `${fill * 100}%`,
              height: '100%',
              borderRadius: 999,
              background: `linear-gradient(90deg, ${C.turq}, ${C.gold})`,
              boxShadow: `0 0 20px ${C.gold}`,
            }}
          />
        </div>
      </div>
      <div style={{marginTop: s.f(16, 12), display: 'flex', gap: s.f(9, 8), flexWrap: 'wrap', justifyContent: s.p ? 'center' : 'flex-start'}}>
        {chips.map((t, i) => {
          const c = spring({frame: frame - 26 - i * 4, fps, config: {damping: 13, stiffness: 200, mass: 0.55}});
          return (
            <span
              key={t}
              style={{
                borderRadius: 999,
                border: '1px solid rgba(255,255,255,.24)',
                background: 'rgba(255,255,255,.09)',
                color: '#fff',
                padding: `${s.f(8, 7)}px ${s.f(16, 14)}px`,
                fontSize: s.f(21, 19),
                fontWeight: 800,
                fontFamily: FONT,
                opacity: c,
                transform: `scale(${c})`,
              }}
            >
              {t}
            </span>
          );
        })}
      </div>
    </>
  );
  return (
    <AbsoluteFill
      style={{
        background: 'radial-gradient(120% 130% at 24% 22%, #17595A 0%, #0A2A2A 50%, #061818 100%)',
        overflow: 'hidden',
        fontFamily: FONT,
      }}
    >
      <div style={{position: 'absolute', right: s.f(-150, -160), bottom: s.f(-200, -200)}}>
        <Girih size={s.u * (s.p ? 500 : 700)} frame={frame * 1.0} color={C.gold} opacity={0.13} />
      </div>
      {s.p ? (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: `${s.f(0, 76)}px ${s.f(0, 36)}px ${s.f(0, 40)}px`,
          }}
        >
          <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center'}}>{text}</div>
          <div style={{marginTop: s.f(0, 26)}}>{card}</div>
        </div>
      ) : (
        <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', padding: '0 84px', gap: 30}}>
          <div style={{flex: 1.02, display: 'flex', flexDirection: 'column', alignItems: 'flex-start'}}>{text}</div>
          <div style={{flex: 0.98, display: 'flex', justifyContent: 'center'}}>{card}</div>
        </div>
      )}
    </AbsoluteFill>
  );
};

const ProofBilingual: React.FC<{lang: Lang}> = ({lang}) => {
  const s = useStage();
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const tw = s.f(470, 560);
  const th = s.f(86, 80);
  const inner = tw - s.f(12, 10);
  const thumbW = inner / 2;
  const cyc = ((frame - 12) % 54 + 54) % 54;
  const pos = interpolate(cyc, [0, 22, 30, 46, 54], [0, 0, 1, 1, 0], {
    ...clamp,
    easing: Easing.inOut(Easing.cubic),
  });
  const toggleS = spring({frame: frame - 14, fps, config: {damping: 13, stiffness: 170, mass: 0.6}});
  const leftActive = pos < 0.5;
  return (
    <AbsoluteFill style={{background: '#041414', overflow: 'hidden', fontFamily: FONT}}>
      <ClipBg src="iqra-clip5-hangul-3d-16x9.mp4" startFrom={0} z0={1.04} z1={1.14} dur={120} pos="50% 46%" />
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(180deg, rgba(4,18,20,.78) 0%, rgba(4,18,20,.34) 30%, rgba(4,18,20,.44) 58%, rgba(4,18,20,.94) 100%)',
        }}
      />
      <AbsoluteFill
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: `0 ${s.f(60, 34)}px`,
        }}
      >
        <div style={{opacity: Math.min(1, frame / 5)}}>
          <Pill color={C.gold} size={s.f(21, 18)}>
            {L(lang, 'IKKI TIL · BITTA IQRA', 'TWO LANGUAGES · ONE IQRA')}
          </Pill>
        </div>
        <div style={{marginTop: s.f(16, 14)}}>
          <Words
            text={L(lang, 'O‘ZBEK VA\nINGLIZ TILIDA', 'IN UZBEK\n& ENGLISH')}
            at={4}
            size={s.f(96, 66)}
            stagger={4}
            align="center"
            color="#fff"
            shadow="0 18px 46px rgba(0,0,0,.65)"
          />
        </div>
        <div
          style={{
            marginTop: s.f(30, 26),
            position: 'relative',
            width: tw,
            height: th,
            borderRadius: 999,
            background: 'rgba(255,255,255,.12)',
            border: '1.5px solid rgba(255,255,255,.28)',
            transform: `scale(${interpolate(toggleS, [0, 1], [0.7, 1])})`,
            opacity: toggleS,
            boxSizing: 'border-box',
            backdropFilter: 'blur(8px)',
          }}
        >
          <div
            style={{
              position: 'absolute',
              top: s.f(6, 5),
              left: s.f(6, 5) + pos * thumbW,
              width: thumbW,
              height: th - s.f(12, 10) - 3,
              borderRadius: 999,
              background: '#fff',
              boxShadow: '0 10px 26px rgba(0,0,0,.35)',
            }}
          />
          <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center'}}>
            <div
              style={{
                flex: 1,
                textAlign: 'center',
                fontSize: s.f(30, 26),
                fontWeight: 900,
                letterSpacing: '0.12em',
                color: leftActive ? C.ink : '#fff',
                fontFamily: FONT,
              }}
            >
              UZBEK
            </div>
            <div
              style={{
                flex: 1,
                textAlign: 'center',
                fontSize: s.f(30, 26),
                fontWeight: 900,
                letterSpacing: '0.12em',
                color: leftActive ? '#fff' : C.ink,
                fontFamily: FONT,
              }}
            >
              ENGLISH
            </div>
          </div>
        </div>
        <div style={{marginTop: s.f(26, 22)}}>
          <Words
            text={L(
              lang,
              'Interfeys, darslar va AI Ustoz — o‘zingiz tanlagan tilda.',
              'Interface, lessons and AI Ustoz — in the language you choose.',
            )}
            at={20}
            size={s.f(30, 25)}
            weight={700}
            stagger={1.3}
            align="center"
            maxWidth={s.f(900, 620)}
            color={C.mint}
            shadow="0 8px 22px rgba(0,0,0,.7)"
          />
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ─────────────────────── Beat 5 · CTA (1440–1680) ─────────────────────── */

const CtaScene: React.FC<{lang: Lang}> = ({lang}) => {
  const s = useStage();
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const logoS = spring({frame: frame - 3, fps, config: {damping: 12, stiffness: 130, mass: 0.65}});
  const urlS = spring({frame: frame - 32, fps, config: {damping: 12, stiffness: 170, mass: 0.55}});
  const pulse = 1 + Math.sin(frame / 9) * 0.025;
  const outFade = interpolate(frame, [222, 240], [0, 1], clamp);
  const sparkles = Array.from({length: 16}).map((_, i) => ({
    x: (i * 37 + 11) % 100,
    y: (i * 53 + 7) % 100,
    d: 2 + ((i * 7) % 4),
    ph: i * 1.3,
  }));
  return (
    <AbsoluteFill
      style={{
        background: 'radial-gradient(120% 120% at 50% 34%, #17595A 0%, #0B2E2E 50%, #051616 100%)',
        overflow: 'hidden',
        fontFamily: FONT,
        alignItems: 'center',
        justifyContent: 'center',
        display: 'flex',
        flexDirection: 'column',
        padding: `0 ${s.f(0, 40)}px`,
      }}
    >
      <div
        style={{
          position: 'absolute',
          width: s.u * (s.p ? 700 : 900),
          height: s.u * (s.p ? 700 : 900),
          borderRadius: '50%',
          background: C.gold,
          opacity: 0.14,
          filter: 'blur(130px)',
          transform: `scale(${1 + Math.sin(frame / 16) * 0.08})`,
        }}
      />
      <div style={{position: 'absolute', left: s.f(-200, -160), top: s.f(-180, -120)}}>
        <Girih size={s.u * (s.p ? 620 : 820)} frame={frame * 0.8} color={C.mint} opacity={0.12} />
      </div>
      <div style={{position: 'absolute', right: s.f(-220, -180), bottom: s.f(-220, -180)}}>
        <Girih size={s.u * (s.p ? 520 : 700)} frame={-frame * 0.7} color={C.gold} opacity={0.14} />
      </div>
      {sparkles.map((p, i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            left: `${p.x}%`,
            top: `${p.y}%`,
            width: p.d * s.u,
            height: p.d * s.u,
            borderRadius: '50%',
            background: C.goldSoft,
            opacity: 0.2 + 0.6 * Math.abs(Math.sin(frame / 11 + p.ph)),
            boxShadow: `0 0 ${10 * s.u}px ${C.goldSoft}`,
          }}
        />
      ))}
      <Img
        src={logo}
        style={{
          width: s.f(120, 110),
          height: s.f(120, 110),
          objectFit: 'contain',
          transform: `scale(${interpolate(logoS, [0, 1], [0.35, 1])}) rotate(${interpolate(logoS, [0, 1], [-14, 0])}deg)`,
          filter: 'drop-shadow(0 24px 44px rgba(0,0,0,.55))',
        }}
      />
      <div style={{marginTop: s.f(2, 2)}}>
        <Words text="Iqra" at={5} size={s.f(108, 88)} stagger={0} align="center" color="#fff" shadow="0 18px 44px rgba(0,0,0,.5)" />
      </div>
      <div style={{marginTop: s.f(22, 18)}}>
        <Words
          text={L(lang, 'Koreys tili, KIIP va TOPIK — bitta platformada', 'Korean, KIIP & TOPIK — in one platform')}
          at={12}
          size={s.f(30, 26)}
          weight={800}
          stagger={1.4}
          align="center"
          maxWidth={s.f(900, 620)}
          color={C.mint}
          shadow="0 8px 24px rgba(0,0,0,.6)"
        />
      </div>
      <div style={{marginTop: s.f(20, 18)}}>
        <Words
          text={L(lang, 'BUGUN BOSHLANG', 'START TODAY')}
          at={22}
          size={s.f(98, 68)}
          stagger={3}
          align="center"
          gradient={`linear-gradient(180deg, #FFF4D2 0%, ${C.gold} 100%)`}
          shadow="0 18px 48px rgba(0,0,0,.55)"
        />
      </div>
      <div style={{marginTop: s.f(22, 20), transform: `scale(${interpolate(urlS, [0, 1], [0.6, 1]) * pulse})`, opacity: urlS}}>
        <div
          style={{
            borderRadius: 999,
            background: '#fff',
            color: C.ink,
            padding: `${s.f(16, 13)}px ${s.f(48, 28)}px`,
            fontSize: s.f(42, 30),
            fontWeight: 900,
            letterSpacing: '-0.02em',
            fontFamily: FONT,
            whiteSpace: 'nowrap',
            boxShadow: `0 0 0 ${s.f(8, 6)}px rgba(240,194,91,.22), 0 24px 60px rgba(0,0,0,.45)`,
          }}
        >
          iqra.useclasspilot.com
        </div>
      </div>
      <div
        style={{
          marginTop: s.f(20, 18),
          display: 'flex',
          gap: s.f(12, 10),
          flexWrap: 'wrap',
          justifyContent: 'center',
        }}
      >
        {[L(lang, 'Bepul', 'Free'), 'AI Ustoz', L(lang, 'QR sertifikat', 'QR certificate'), 'UZ · EN'].map((t, i) => {
          const c = spring({frame: frame - 44 - i * 3, fps, config: {damping: 13, stiffness: 200, mass: 0.55}});
          return (
            <span
              key={t}
              style={{
                borderRadius: 999,
                border: '1px solid rgba(255,255,255,.26)',
                background: 'rgba(255,255,255,.1)',
                color: '#fff',
                padding: `${s.f(10, 9)}px ${s.f(22, 18)}px`,
                fontSize: s.f(24, 21),
                fontWeight: 800,
                opacity: c,
                transform: `scale(${c})`,
              }}
            >
              {t}
            </span>
          );
        })}
      </div>
      <div style={{marginTop: s.f(18, 16), opacity: interpolate(frame, [60, 76], [0, 1], clamp)}}>
        <span style={{fontSize: s.f(20, 18), fontWeight: 700, letterSpacing: '0.16em', color: 'rgba(255,255,255,.55)', fontFamily: FONT}}>
          {L(lang, 'SAMARQANDDAN KOREYAGA', 'FROM SAMARKAND TO KOREA')}
        </span>
      </div>
      <AbsoluteFill style={{background: '#041212', opacity: outFade, pointerEvents: 'none'}} />
    </AbsoluteFill>
  );
};

/* ─────────────────────────── main composition ─────────────────────────── */

export const LaunchFilm: React.FC<{lang: Lang; portrait: boolean}> = ({lang, portrait}) => {
  const {width, height, fps} = useVideoConfig();
  const frame = useCurrentFrame();
  const u = portrait ? width / 720 : width / 1280;
  const stage: Stage = {
    p: portrait,
    u,
    f: (a: number, b: number) => (portrait ? b : a) * u,
    width,
    height,
    fps,
  };
  return (
    <StageCtx.Provider value={stage}>
      <AbsoluteFill style={{background: C.deep, fontFamily: FONT, overflow: 'hidden'}}>
        <Audio src={staticFile(`audio/audio-${lang}.wav`)} />

        {/* Beat 1 · ROOTS — 0–240 */}
        <Sequence from={0} durationInFrames={38}>
          <Cut dur={38} mode="punch">
            <RootNameCut
              kicker={L(lang, 'IX ASR · XORAZM', '9TH CENTURY · KHWARAZM')}
              name={L(lang, 'AL-XORAZMIY', 'AL-KHWARIZMI')}
              sub={L(lang, 'Algebra va algoritm otasi', 'Father of algebra and the algorithm')}
              from={0}
              z0={1.03}
              z1={1.1}
              dur={38}
            />
          </Cut>
        </Sequence>
        <Sequence from={38} durationInFrames={32}>
          <Cut dur={32} mode="punch" flash>
            <RootNameCut
              kicker={L(lang, 'X ASR · BUXORO', '10TH CENTURY · BUKHARA')}
              name={L(lang, 'IBN SINO', 'IBN SINA')}
              sub={L(lang, '«Tib qonunlari» muallifi', 'Author of the Canon of Medicine')}
              from={38}
              z0={1.03}
              z1={1.12}
              dur={32}
            />
          </Cut>
        </Sequence>
        <Sequence from={70} durationInFrames={40}>
          <Cut dur={40} mode="punch" flash>
            <RootNameCut
              kicker="SAMARQAND · REGISTON"
              name="SAMARQAND"
              sub={L(lang, 'Ilm va yulduzlar shahri', 'City of knowledge and stars')}
              from={70}
              z0={1.03}
              z1={1.14}
              dur={40}
            />
          </Cut>
        </Sequence>
        <Sequence from={110} durationInFrames={130}>
          <Cut dur={130} mode="punch" flash>
            <RootsFuture lang={lang} />
          </Cut>
        </Sequence>

        {/* Beat 2 · PROBLEM — 240–480 */}
        <Sequence from={240} durationInFrames={102}>
          <Cut dur={102} mode="whipR">
            <ProblemCut lang={lang} />
          </Cut>
        </Sequence>
        <Sequence from={342} durationInFrames={72}>
          <Cut dur={72} mode="punch">
            <ScatterCut lang={lang} />
          </Cut>
        </Sequence>
        <Sequence from={414} durationInFrames={66}>
          <Cut dur={66} mode="zoomout" flash>
            <LogoSting lang={lang} />
          </Cut>
        </Sequence>

        {/* Beat 3 · PRODUCT — 480–1080 */}
        <Sequence from={480} durationInFrames={108}>
          <Cut dur={108} mode="whipR">
            <ProductTrack lang={lang} />
          </Cut>
        </Sequence>
        <Sequence from={588} durationInFrames={102}>
          <Cut dur={102} mode="punch" flash>
            <ProductAI lang={lang} />
          </Cut>
        </Sequence>
        <Sequence from={690} durationInFrames={102}>
          <Cut dur={102} mode="whipL">
            <ProductSpeaking lang={lang} />
          </Cut>
        </Sequence>
        <Sequence from={792} durationInFrames={102}>
          <Cut dur={102} mode="punch">
            <ProductExam lang={lang} />
          </Cut>
        </Sequence>
        <Sequence from={894} durationInFrames={90}>
          <Cut dur={90} mode="whipR">
            <ProductAudio lang={lang} />
          </Cut>
        </Sequence>
        <Sequence from={984} durationInFrames={96}>
          <Cut dur={96} mode="punch">
            <ProductCommunity lang={lang} />
          </Cut>
        </Sequence>

        {/* Beat 4 · PROOF — 1080–1440 */}
        <Sequence from={1080} durationInFrames={120}>
          <Cut dur={120} mode="rise">
            <ProofCert lang={lang} />
          </Cut>
        </Sequence>
        <Sequence from={1200} durationInFrames={120}>
          <Cut dur={120} mode="punch" flash>
            <ProofMemory lang={lang} />
          </Cut>
        </Sequence>
        <Sequence from={1320} durationInFrames={120}>
          <Cut dur={120} mode="rise">
            <ProofBilingual lang={lang} />
          </Cut>
        </Sequence>

        {/* Beat 5 · CTA — 1440–1680 */}
        <Sequence from={1440} durationInFrames={240}>
          <Cut dur={240} mode="fade">
            <CtaScene lang={lang} />
          </Cut>
        </Sequence>

        {/* brand progress line */}
        <div
          style={{
            position: 'absolute',
            left: 0,
            bottom: 0,
            height: Math.max(4, 5 * u),
            width: `${(frame / TOTAL) * 100}%`,
            background: `linear-gradient(90deg, ${C.turq}, ${C.gold})`,
            opacity: 0.92,
            zIndex: 60,
          }}
        />
      </AbsoluteFill>
    </StageCtx.Provider>
  );
};
