import type { SceneName } from '../data/types'

/**
 * Original flat illustrations for the 그림 보고 말하기 task. They are drawn here as
 * inline SVG — no stock photos, no third-party art. One scene per task, 320 × 200,
 * pastel palette that sits calmly inside the app's canvas.
 */

const SKY = '#E9F1FB'
const GROUND = '#E3E8EE'
const INK = '#2C3440'
const COAT = '#4C6FA8'
const COAT2 = '#7A8FAE'
const WARM = '#E9B26A'
const GREEN = '#8FBF9F'
const WHITE = '#FFFFFF'

function Person({
  x,
  y,
  coat = COAT,
  scale = 1,
  arm = false,
}: {
  x: number
  y: number
  coat?: string
  scale?: number
  arm?: boolean
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <circle cx="0" cy="-30" r="7.5" fill="#F0C9A8" stroke={INK} strokeWidth="1.4" />
      <path d="M-9 -21h18l4 24h-26z" fill={coat} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M-4 -1v14M4 -1v14" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
      {arm ? <path d="M9 -16l10 10" stroke={INK} strokeWidth="2.4" strokeLinecap="round" /> : null}
    </g>
  )
}

function BusStop() {
  return (
    <svg viewBox="0 0 320 200" role="img" aria-label="버스 정류장에서 비를 맞으며 버스를 기다리는 사람들">
      <rect width="320" height="200" fill={SKY} />
      <rect y="148" width="320" height="52" fill={GROUND} />
      {/* buildings */}
      <g opacity="0.55">
        <rect x="14" y="72" width="46" height="76" rx="4" fill="#D3DDEA" />
        <rect x="66" y="52" width="38" height="96" rx="4" fill="#C9D5E4" />
        <rect x="228" y="64" width="54" height="84" rx="4" fill="#D3DDEA" />
      </g>
      {Array.from({ length: 8 }).map((_, i) => (
        <rect key={i} x={22 + (i % 3) * 12} y={82 + Math.floor(i / 3) * 16} width="7" height="9" fill="#EFF4FA" />
      ))}
      {Array.from({ length: 6 }).map((_, i) => (
        <rect key={i} x={72 + (i % 2) * 14} y={62 + Math.floor(i / 2) * 18} width="7" height="9" fill="#EFF4FA" />
      ))}
      {/* rain */}
      {Array.from({ length: 26 }).map((_, i) => (
        <line
          key={i}
          x1={12 + (i * 47) % 300}
          y1={18 + (i * 23) % 110}
          x2={6 + (i * 47) % 300}
          y2={34 + (i * 23) % 110}
          stroke="#B9CFE8"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      ))}
      {/* stop sign */}
      <rect x="112" y="86" width="4" height="64" fill={INK} opacity="0.75" />
      <rect x="92" y="70" width="44" height="18" rx="5" fill="#2E6DB4" />
      <rect x="98" y="76" width="32" height="3" rx="1.5" fill="#DCEBFF" />
      <rect x="98" y="81" width="22" height="3" rx="1.5" fill="#DCEBFF" />
      {/* bench */}
      <rect x="132" y="128" width="52" height="6" rx="3" fill="#C2CCD8" />
      <rect x="136" y="134" width="4" height="16" fill="#B4BFCB" />
      <rect x="176" y="134" width="4" height="16" fill="#B4BFCB" />
      {/* umbrella person */}
      <Person x={74} y={152} coat={COAT} arm />
      <path d="M74 -58a26 26 0 0 1 26 20H48a26 26 0 0 1 26-20z" transform="translate(0 152)" fill={WARM} stroke={INK} strokeWidth="1.4" />
      <line x1="74" y1="94" x2="74" y2="132" stroke={INK} strokeWidth="2" />
      {/* second person */}
      <Person x={156} y={152} coat={COAT2} />
      <rect x="168" y="122" width="14" height="16" rx="3" fill="#C7D3E1" stroke={INK} strokeWidth="1.2" />
      {/* bus arriving */}
      <g>
        <rect x="214" y="112" width="86" height="40" rx="8" fill="#5E8FBF" stroke={INK} strokeWidth="1.4" />
        <rect x="222" y="119" width="30" height="14" rx="3" fill="#DCEBFA" />
        <rect x="258" y="119" width="30" height="14" rx="3" fill="#DCEBFA" />
        <circle cx="232" cy="154" r="7" fill={INK} />
        <circle cx="284" cy="154" r="7" fill={INK} />
        <rect x="214" y="138" width="86" height="4" fill="#EAF2FA" opacity="0.8" />
      </g>
    </svg>
  )
}

function Market() {
  return (
    <svg viewBox="0 0 320 200" role="img" aria-label="시장에서 과일을 사는 사람들">
      <rect width="320" height="200" fill="#FBF3E7" />
      <rect y="150" width="320" height="50" fill="#E9E2D6" />
      {/* stall */}
      <rect x="20" y="52" width="200" height="10" rx="4" fill="#B5533F" />
      {Array.from({ length: 8 }).map((_, i) => (
        <path key={i} d={`M${22 + i * 25} 52h13v14h-13z`} fill={i % 2 ? '#EBD9C4' : '#D9634A'} />
      ))}
      <rect x="28" y="66" width="184" height="6" fill="#8B4A3A" opacity="0.6" />
      <rect x="30" y="70" width="6" height="82" fill="#9A6B52" />
      <rect x="206" y="70" width="6" height="82" fill="#9A6B52" />
      {/* table */}
      <rect x="30" y="112" width="184" height="8" fill="#C79A76" />
      {/* crates */}
      <rect x="42" y="94" width="42" height="18" rx="3" fill="#E7C89B" stroke={INK} strokeWidth="1.2" />
      <rect x="92" y="94" width="42" height="18" rx="3" fill="#E7C89B" stroke={INK} strokeWidth="1.2" />
      {[0, 1, 2, 3, 4].map((i) => (
        <circle key={i} cx={50 + i * 8} cy={101} r="4" fill="#D94F3D" />
      ))}
      {[0, 1, 2, 3, 4].map((i) => (
        <circle key={i} cx={100 + i * 8} cy={101} r="4" fill="#E8A33D" />
      ))}
      <rect x="146" y="90" width="34" height="22" rx="3" fill="#CFE0C7" stroke={INK} strokeWidth="1.2" />
      {[0, 1, 2].map((i) => (
        <ellipse key={i} cx={153 + i * 10} cy={98} rx="5" ry="7" fill={GREEN} />
      ))}
      {/* vendor */}
      <Person x={262} y={152} coat={INK} scale={1.05} arm />
      <rect x="244" y="126" width="20" height="14" rx="3" fill={WARM} stroke={INK} strokeWidth="1.2" />
      {/* shopper with bag */}
      <Person x={120} y={160} coat={COAT} />
      <path d="M136 132h14l-2 20h-10z" fill="#EFE3D2" stroke={INK} strokeWidth="1.2" />
      <circle cx="98" cy="168" r="0" />
    </svg>
  )
}

function Clinic() {
  return (
    <svg viewBox="0 0 320 200" role="img" aria-label="병원 접수처에서 접수하는 환자와 간호사">
      <rect width="320" height="200" fill="#EDF6F3" />
      <rect y="152" width="320" height="48" fill="#DCE7E3" />
      {/* wall sign */}
      <rect x="24" y="28" width="70" height="26" rx="5" fill="#3B8A72" />
      <path d="M59 34v14M52 41h14" stroke="#EAF7F2" strokeWidth="3.4" strokeLinecap="round" />
      <rect x="102" y="34" width="92" height="14" rx="4" fill="#CFE3DC" />
      {/* desk */}
      <rect x="36" y="112" width="164" height="10" rx="4" fill="#CBB79E" />
      <rect x="36" y="122" width="164" height="34" fill="#DFE9E5" />
      <rect x="36" y="122" width="164" height="3" fill="#C9D8D2" />
      {/* monitor */}
      <rect x="54" y="88" width="40" height="24" rx="3" fill={INK} opacity="0.85" />
      <rect x="58" y="92" width="32" height="15" rx="2" fill="#BFE3D8" />
      <rect x="71" y="112" width="6" height="4" fill={INK} opacity="0.6" />
      {/* papers */}
      <rect x="130" y="102" width="26" height="10" rx="2" fill={WHITE} stroke="#C9D8D2" />
      <rect x="132" y="105" width="20" height="2" fill="#C9D8D2" />
      <rect x="132" y="108" width="14" height="2" fill="#C9D8D2" />
      {/* nurse behind desk */}
      <g transform="translate(190 112)">
        <circle cx="0" cy="-42" r="9" fill="#F0C9A8" stroke={INK} strokeWidth="1.3" />
        <path d="M-11 -33h22l5 33h-32z" fill="#E8F1EE" stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
        <path d="M-6 -40a6 6 0 0 1 12 0" fill="#5B6B7A" />
        <rect x="-2" y="-30" width="4" height="12" fill="#3B8A72" opacity="0.7" />
      </g>
      {/* patient seated */}
      <Person x={92} y={168} coat="#5D7FA8" />
      <rect x="66" y="172" width="52" height="6" rx="3" fill="#C3CFCB" />
      <rect x="70" y="178" width="4" height="14" fill="#B4C0BC" />
      <rect x="110" y="178" width="4" height="14" fill="#B4C0BC" />
      {/* plant */}
      <rect x="244" y="140" width="26" height="30" rx="4" fill="#CFE0D2" stroke={INK} strokeWidth="1.2" />
      <path d="M257 140c-14-6-18-22-8-30 10 6 12 18 8 30z" fill={GREEN} />
      <path d="M257 140c14-8 16-24 6-32-9 8-10 20-6 32z" fill="#7FB090" />
    </svg>
  )
}

function Office() {
  return (
    <svg viewBox="0 0 320 200" role="img" aria-label="사무실에서 점심 도시락을 먹는 동료들">
      <rect width="320" height="200" fill="#F1F3F8" />
      <rect y="156" width="320" height="44" fill="#E0E4EC" />
      {/* window */}
      <rect x="206" y="24" width="92" height="74" rx="4" fill="#DCEAF7" stroke="#C3D2E2" strokeWidth="2" />
      <rect x="250" y="24" width="2" height="74" fill="#C3D2E2" />
      <rect x="206" y="58" width="92" height="2" fill="#C3D2E2" />
      <rect x="214" y="40" width="26" height="34" fill="#C7D8E8" />
      <rect x="258" y="32" width="30" height="40" fill="#CFDDEB" />
      {/* table */}
      <rect x="24" y="118" width="196" height="9" rx="4" fill="#C9B49B" />
      <rect x="34" y="127" width="7" height="34" fill="#B7A48D" />
      <rect x="200" y="127" width="7" height="34" fill="#B7A48D" />
      {/* lunch boxes */}
      <rect x="48" y="106" width="34" height="12" rx="2" fill="#EAD9C2" stroke={INK} strokeWidth="1.1" />
      <rect x="92" y="106" width="34" height="12" rx="2" fill="#E7CDBB" stroke={INK} strokeWidth="1.1" />
      <rect x="136" y="106" width="34" height="12" rx="2" fill="#EAD9C2" stroke={INK} strokeWidth="1.1" />
      <circle cx="65" cy="112" r="3" fill="#D0793C" />
      <circle cx="109" cy="112" r="3" fill="#C24B3F" />
      <circle cx="153" cy="112" r="3" fill="#6FA36F" />
      {/* coffee */}
      <rect x="176" y="98" width="14" height="20" rx="3" fill={WHITE} stroke={INK} strokeWidth="1.2" />
      <rect x="176" y="98" width="14" height="4" fill="#8B5A3C" />
      {/* three people */}
      <Person x={62} y={164} coat={COAT} />
      <Person x={110} y={164} coat="#8D7AB0" />
      <Person x={158} y={164} coat={COAT2} arm />
      {/* chair backs */}
      <rect x="38" y="150" width="18" height="26" rx="4" fill="#CBD3DE" />
      <rect x="186" y="150" width="18" height="26" rx="4" fill="#CBD3DE" />
      {/* wall clock */}
      <circle cx="40" cy="44" r="14" fill={WHITE} stroke="#C3CBD6" strokeWidth="2" />
      <path d="M40 36v9l7 4" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

const SCENES: Record<SceneName, () => JSX.Element> = {
  bus_stop: BusStop,
  market: Market,
  clinic: Clinic,
  office: Office,
}

export function SceneArt({ name }: { name: SceneName }) {
  const Art = SCENES[name] ?? BusStop
  return (
    <div className="overflow-hidden rounded-[16px] border border-hairline bg-card">
      <Art />
    </div>
  )
}
