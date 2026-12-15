import type { UnitId, Video } from './types'

/**
 * 30 official KIIP unit videos on the Ministry of Justice channel @kiip7543
 * (이민통합과KIIP). IDs and titles were verified by oEmbed during Phase 1
 * (BLUEPRINT.md §5.1) — mapped by returned title, never by list position.
 * Embedded through youtube-nocookie.com; never re-hosted or downloaded.
 */
export const VIDEOS: Video[] = [
  { unit: 'c1-1', label: '초급1 1과', title: '1과 안녕하세요', yt: 'cHG_dOeNFyg', source: 'official' },
  { unit: 'c1-2', label: '초급1 2과', title: '2과 방에 책상이 있어요', yt: 'VvutFo_7z9o', source: 'official' },
  { unit: 'c1-3', label: '초급1 3과', title: '3과 한국어를 배워요', yt: 'KJjP4AL5Brg', source: 'official' },
  { unit: 'c1-4', label: '초급1 4과', title: '4과 라흐만 씨가 식당에 가요', yt: 'mtj6ltuyVKs', source: 'official' },
  { unit: 'c1-5', label: '초급1 5과', title: '5과 오늘은 5월 5일이에요', yt: 'zUqleKNrFRA', source: 'official' },
  { unit: 'c1-6', label: '초급1 6과', title: '6과 9시부터 6시까지 일해요', yt: 'OgjuKbrKWR4', source: 'official' },
  { unit: 'c1-7', label: '초급1 7과', title: '7과 김치찌개 하나 주세요', yt: 'vljGr-6H0rA', source: 'official' },
  { unit: 'c1-8', label: '초급1 8과', title: '8과 칫솔하고 치약을 삽니다', yt: '_tyLr_7OFsg', source: 'official' },
  { unit: 'c1-9', label: '초급1 9과', title: '9과 지난 주말에 친구를 만났어요', yt: 'q2-u_yd1x20', source: 'official' },
  { unit: 'c1-10', label: '초급1 10과', title: '10과 아버지는 요리를 잘하세요', yt: 'q3sCdGUu1GE', source: 'official' },
  { unit: 'c1-11', label: '초급1 11과', title: '11과 어버이날에 부모님께 꽃을 드려요', yt: 'C2VIOf2pQdI', source: 'official' },
  { unit: 'c1-12', label: '초급1 12과', title: '12과 이번 휴가에 뭐 할 거예요', yt: 'C8IwakAxeFQ', source: 'official' },
  { unit: 'c1-13', label: '초급1 13과', title: '13과 버스로 공항에 가요', yt: 'UpH-cbneT84', source: 'official' },
  { unit: 'c1-14', label: '초급1 14과', title: '14과 저녁 7시에 만날까요', yt: 'QOR_W21rql4', source: 'official' },
  { unit: 'c1-15', label: '초급1 15과', title: '15과 오늘 날씨가 정말 덥네요', yt: 'BXNm54YBBoE', source: 'official' },
  { unit: 'c1-16', label: '초급1 16과', title: '16과 배가 아파서 병원에 가요', yt: 'YTK-IZOiNOE', source: 'official' },
  { unit: 'c1-17', label: '초급1 17과', title: '17과 사진을 찍지 마세요', yt: 'KFDmxHvUh2Q', source: 'official' },
  { unit: 'c1-18', label: '초급1 18과', title: '18과 한국 생활은 조금 힘든데 재미있어요', yt: 'nSRQCwFxMpU', source: 'official' },
  { unit: 'c2-1', label: '초급2 1과', title: '1과 제 고향은 경치가 아름다운 곳이에요', yt: 'e09Oy8ilofs', source: 'official' },
  { unit: 'c2-2', label: '초급2 2과', title: '2과 쓰레기는 내가 버릴게요', yt: 'DGVjeBSgSFs', source: 'official' },
  { unit: 'c2-3', label: '초급2 3과', title: '3과 이걸로 한번 입어 보세요', yt: 'mk0Cye2YeZk', source: 'official' },
  { unit: 'c2-4', label: '초급2 4과', title: '4과 지금 통화할 수 있어요', yt: '_NF5AFUklFI', source: 'official' },
  { unit: 'c2-5', label: '초급2 5과', title: '5과 많이 아프면 이 약을 드세요', yt: 'Pi89vRFfG3A', source: 'official' },
  { unit: 'c2-6', label: '초급2 6과', title: '6과 맛있는 음식을 먹을 때 행복해요', yt: 'WHmTlOcSbg0', source: 'official' },
  { unit: 'c2-7', label: '초급2 7과', title: '7과 집들이니까 세제나 휴지를 가져갈게요', yt: '5Re0ruTkBg4', source: 'official' },
  { unit: 'c2-8', label: '초급2 8과', title: '8과 9월부터 한국어 수업을 듣기로 했어요', yt: 'QXn9KgknXz0', source: 'official' },
  { unit: 'c2-9', label: '초급2 9과', title: '9과 근처에 자주 가는 식당이 있어요', yt: 'M3UKcUeZUw8', source: 'official' },
  { unit: 'c2-10', label: '초급2 10과', title: '10과 시청 옆에 있는데 가까워요', yt: 'EBvNtZTxzPU', source: 'official' },
  { unit: 'c2-11', label: '초급2 11과', title: '11과 보름달을 보면서 소원을 빌어요', yt: '60PFNU84lnc', source: 'official' },
  { unit: 'c2-12', label: '초급2 12과', title: '12과 실수를 자주 하는 편이에요', yt: '7hHKoWjHQAg', source: 'official' },
]

export const videoFor = (unit: UnitId): Video | undefined =>
  VIDEOS.find((v) => v.unit === unit)

export const UNIT_LABEL: Record<UnitId, string> = VIDEOS.reduce(
  (acc, v) => ({ ...acc, [v.unit]: v.label }),
  {} as Record<UnitId, string>,
)
