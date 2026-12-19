import type { PlazaStatus } from "@/types/plaza";

export const PLAZA_BACKGROUND = {
  src: "/sprites/bg/ground.png",
  width: 1670,
  height: 942,
} as const;

/** 상태 버튼 표시 정보. 이름/아이콘은 여기 한 곳만 고치면 전체에 반영됨 */
export const PLAZA_STATUS_OPTIONS: ReadonlyArray<{
  value: PlazaStatus;
  label: string;
  /** 이모지 아이콘 (이름표와 버튼에 공통 사용) */
  icon: string;
}> = [
  { value: "study", label: "공부 중", icon: "📖" },
  { value: "assignment", label: "과제 중", icon: "📝" },
  { value: "rest", label: "쉬는 중", icon: "☕" },
];

export const PLAZA_STATUS_MAP = Object.fromEntries(
  PLAZA_STATUS_OPTIONS.map((o) => [o.value, o]),
) as Record<PlazaStatus, (typeof PLAZA_STATUS_OPTIONS)[number]>;

/** 모닥불 중심 좌표 (배경 이미지 대비 %) — 조명 계산과 모바일 첫 스크롤 위치 기준 */
export const PLAZA_CAMPFIRE = { x: 50.3, y: 59 } as const;

// ─────────────── 아래 숫자들은 dev 화면 보면서 직접 조정 ───────────────

/**
 * 캐릭터 키 (배경 높이 대비 %), 원근 배율 1.0일 때 기준.
 * 배율 중간(약 0.95)에서 키가 약 7.5%가 되도록 잡은 값
 */
export const CHARACTER_HEIGHT_PERCENT = 7.9;

/** 원근: 가장 먼 곳(Y_FAR) 배율 / 가장 가까운 곳(Y_NEAR) 배율 */
export const PERSPECTIVE_SCALE_MIN = 0.5;
export const PERSPECTIVE_SCALE_MAX = 1.4;
/** 원근 배율이 MIN / MAX가 되는 y 좌표(%). 좌석 y 범위(약 49~83)에 맞춤 */
export const PERSPECTIVE_Y_FAR = 49;
export const PERSPECTIVE_Y_NEAR = 83;

/** 그림자: 진하기(0~1), 가로 크기(캐릭터 가로폭 대비 배수), 세로/가로 비율 */
/** 배율 1.0 기준 진하기. 실제는 배율을 곱하되 SHADOW_MIN_OPACITY 아래로는 안 내려감 */
export const SHADOW_OPACITY = 0.45;
/** 작은(먼) 캐릭터도 그림자가 보이도록 하는 최소 진하기 / 최대 진하기 */
export const SHADOW_MIN_OPACITY = 0.4;
export const SHADOW_MAX_OPACITY = 0.7;
export const SHADOW_WIDTH_RATIO = 0.9;
export const SHADOW_ASPECT = 0.28;

/** 조명: 모닥불에서 이 거리(배경 가로 대비 %) 이상 멀면 완전 밤 톤 */
export const LIGHT_RADIUS_PERCENT = 30;
/** 모닥불 바로 옆 / 멀리 있을 때의 밝기 (1 = 원본) */
export const LIGHT_BRIGHTNESS_NEAR = 1.05;
export const LIGHT_BRIGHTNESS_FAR = 0.85;
/** 모닥불 바로 옆에서의 주황빛 세기 (sepia 0~1, saturate 추가분) */
export const LIGHT_WARM_SEPIA = 0.45;
export const LIGHT_WARM_SATURATE = 0.6;
/** 밤 톤은 어둡게만: 채도·대비는 유지하거나 살짝 올림 (1 = 원본). 투명도는 쓰지 않음 */
export const LIGHT_SATURATE_FAR = 1.05;
export const LIGHT_CONTRAST = 1.05;

/** 이름표 글자 크기 (배경 가로 대비 %, 원근 배율 1.0 기준) */
export const LABEL_FONT_CQW = 0.6;
/** 이름표가 원근 배율을 따라가는 정도 (0 = 항상 같은 크기, 1 = 캐릭터와 동일) */
export const LABEL_PERSPECTIVE_FACTOR = 1;
/** 먼 곳 이름표가 너무 작아지지 않게 하는 최소 비율 (1.0 기준 글자 크기 대비) */
export const LABEL_MIN_RATIO = 0.6;
/** 이름표 글자 최소 크기 (화면 px). 먼 캐릭터도 이 아래로는 작아지지 않음 */
export const LABEL_MIN_FONT_PX = 12;
/** 머리 꼭대기와 이름표(내 캐릭터는 ▼ 포함) 아래쪽 사이 간격 (배경 가로 대비 %, 모든 캐릭터 동일) */
export const LABEL_GAP_CQW = 0.4;
/** 이름표 상태 아이콘 크기 (이름표 글자 크기 대비 em) */
export const STATUS_ICON_SIZE_EM = 1;

// ─────────────── 색감 (차분하게) ───────────────

/** 배경 채도 / 밝기 (1 = 원본) */
export const BACKGROUND_SATURATE = 0.85;
export const BACKGROUND_BRIGHTNESS = 0.9;
/** 화면 가장자리 비네트 진하기 (0~1, 0 = 없음) 와 어두워지기 시작하는 반경(%) */
export const VIGNETTE_STRENGTH = 0.25;
export const VIGNETTE_CLEAR_PERCENT = 55;

/** 내 캐릭터 강조: ▼ 크기(이름표 글자 대비 em), 발밑 링 두께(배경 가로 대비 %), glow 크기(%) */
export const MY_ARROW_SIZE_EM = 2.5;
export const MY_RING_WIDTH_CQW = 0.35;
export const MY_RING_GLOW_CQW = 1;

/**
 * 모닥불 스포트라이트(배경 전용 어둠): 모닥불 중심 반경 CLEAR 안은 투명,
 * FADE에서 STRENGTH까지 어두워짐 (단위: 광장 가로 대비 %). 비네트와 겹치면 합쳐지므로
 * 두 세기를 같이 보고 조절 (가장자리 모서리 합산 어둠 ≈ 1 - (1-스포트)(1-비네트))
 */
export const SPOTLIGHT_STRENGTH = 0.28;
export const SPOTLIGHT_CLEAR_CQW = 12;
export const SPOTLIGHT_FADE_CQW = 55;

/** UI 강조색: 내 이름표 / 내 표시 / 선택된 상태 버튼 (채도 낮은 따뜻한 베이지·앰버) */
export const UI_ACCENT = "#d8bc8e";
export const UI_ACCENT_TEXT = "#3a2c1c";
/** 내 이름표 배경 */
export const UI_ACCENT_LABEL_BG = "rgba(160, 125, 80, 0.55)";
/** 일반 이름표 / 상태 버튼 배경 (더 투명하고 부드럽게) */
export const UI_LABEL_BG = "rgba(45, 35, 30, 0.35)";
export const UI_BUTTON_BG = "rgba(45, 35, 30, 0.45)";

// ─────────────── 응원(🍠) ───────────────

/** 같은 사람에게 다시 보낼 수 있을 때까지의 시간 */
export const CHEER_COOLDOWN_MS = 30_000;
/** 보낸 직후 카드에 "건넸어요" 확인 문구를 보여주는 시간 (쿨다운 시작 기준) */
export const CHEER_SENT_NOTICE_MS = 2_500;
/** 받은 응원 토스트가 떠 있는 시간 (여러 개면 차례로) */
export const CHEER_TOAST_DURATION_MS = 3_500;
/** 열린 프로필 카드 z-index: 내 이름표(100000)보다 위. 하단 상태 버튼은 광장 영역 밖이라 항상 카드보다 위 */
export const PROFILE_CARD_Z_INDEX = 200000;
/** 프로필 카드 배경: 따뜻한 다크 브라운 + 약간의 투명도 (꼬리도 같은 값) */
export const UI_CARD_BG = "rgba(74, 52, 38, 0.85)";
/** 프로필 카드 뒤 흐림 (px) */
export const CARD_BLUR_PX = 4;
/** 프로필 카드 모서리 둥글기 (카드 글자 크기 대비 em) */
export const CARD_RADIUS_EM = 0.9;
/** 말풍선 꼬리: 높이 / 밑변 너비 (카드 글자 크기 대비 em). 높이만큼 카드와 이름표 간격이 벌어짐 */
export const CARD_TAIL_HEIGHT_EM = 0.55;
export const CARD_TAIL_WIDTH_EM = 1;
/** 꼬리 끝과 이름표 사이 남기는 작은 틈 (em) */
export const CARD_TAIL_GAP_EM = 0.1;
/** 🍠 버튼 안 아이콘 크기 (버튼 글자 대비 em) */
export const CHEER_ICON_SIZE_EM = 1.3;

// ─────────────── 응원 애니메이션 (ms) ───────────────

/** 토스트가 내려오며 나타나는 시간 / 올라가며 사라지는 시간 (사라짐은 표시 시간 끝에 맞춰 시작) */
export const ANIM_TOAST_IN_MS = 250;
export const ANIM_TOAST_OUT_MS = 300;
/** 프로필 카드가 톡 튀어나오는 시간 */
export const ANIM_CARD_POP_MS = 180;
/** 🍠이 머리 위에서 떠올라 사라지는 시간 (보낼 때 / 받을 때 공통) */
export const ANIM_CHEER_FLOAT_MS = 1100;
/**
 * 보낼 때 카드가 열려 있으면 🍠이 카드의 🍠 버튼 위치에서 시작해 카드 위로 떠오름 (🍠 글자 크기 대비 em).
 * START: 카드 아래변에서 🍠 아래변까지 높이 / RISE: 떠오르는 높이
 */
export const ANIM_FLOAT_CARD_START_EM = 1.4;
/** 카드 없이 이름표 위에서 시작할 때 떠오르는 높이 (🍠 글자 크기 대비 em) */
export const ANIM_FLOAT_RISE_EM = 2.6;
export const ANIM_FLOAT_CARD_RISE_EM = 4.5;
/** 내 상태 아이콘이 통 튀는 시간 */
export const ANIM_STATUS_BOUNCE_MS = 350;
/** 응원 받는 캐릭터가 폴짝 뛰는 시간 / 점프 높이 (캐릭터 키 대비 비율) */
export const ANIM_HOP_MS = 500;
export const ANIM_HOP_HEIGHT_RATIO = 0.15;
/** 폴짝 납작(뛰기 직전·착지) / 길쭉(공중) 정도: 0.1 = 가로세로 10% (발바닥 기준) */
export const ANIM_HOP_SQUASH = 0.1;
export const ANIM_HOP_STRETCH = 0.1;
/**
 * 🍠 받을 때(내 머리 위): 위에서 내려와 착지 → 살짝 통 튀며 멈춤 → 김 → 함께 흐려지며 사라짐.
 * 폴짝(ANIM_HOP_MS)은 착지 시점(ANIM_DROP_LAND_MS)에 맞춰 시작
 */
/** 전체 시간 */
export const ANIM_DROP_MS = 1500;
/** 내려와서 착지하기까지 시간 / 내려오기 시작하는 높이 (🍠 글자 크기 대비 em) */
export const ANIM_DROP_LAND_MS = 450;
export const ANIM_DROP_HEIGHT_EM = 2.6;
/** 착지 후 통 튀는 시간 / 튀어오르는 높이 (em) */
export const ANIM_DROP_BOUNCE_MS = 250;
export const ANIM_DROP_BOUNCE_HEIGHT_EM = 0.25;
/** 나타날 때 / 사라질 때 흐려지는 시간 (사라짐은 전체 시간 끝에 맞춰 끝남) */
export const ANIM_DROP_FADE_IN_MS = 150;
export const ANIM_DROP_FADE_OUT_MS = 300;

/**
 * 🍠 위로 피어오르는 김. 보낼 때(상대 머리 위)는 은은하게, 받을 때(내 머리 위)는 풍성하게.
 * count: 줄 수 / durationMs: 한 줄 재생 시간 / startDelayMs·staggerMs: 첫 줄 시작 지연·줄 사이 간격
 * leftMinPercent~leftMaxPercent: 🍠 폭 안에서 줄이 놓이는 범위 / widthEm·heightEm: 한 줄 크기(🍠 글자 대비)
 * riseEm: 올라가는 높이 / peakOpacity·alpha: 가장 진할 때 투명도·줄 아래쪽 진하기 / bottomPercent: 시작 높이(🍠 아래변 기준 %)
 */
export const STEAM_SEND = {
  count: 3,
  durationMs: 800,
  startDelayMs: 150,
  staggerMs: 150,
  leftMinPercent: 20,
  leftMaxPercent: 80,
  widthEm: 0.12,
  heightEm: 0.5,
  riseEm: 0.9,
  peakOpacity: 0.65,
  alpha: 0.85,
  bottomPercent: 85,
} as const;
export const STEAM_RECEIVE = {
  count: 5,
  durationMs: 750,
  startDelayMs: 0,
  staggerMs: 90,
  leftMinPercent: 15,
  leftMaxPercent: 85,
  widthEm: 0.13,
  heightEm: 0.8,
  riseEm: 1.4,
  peakOpacity: 0.9,
  alpha: 0.95,
  bottomPercent: 80,
} as const;

/** 토스트가 합쳐지며 연장되더라도 처음 뜬 시점부터 최대 이 시간까지만 표시 */
export const CHEER_TOAST_MAX_MS = 7_000;
/** 토스트 한 개에 이름을 나열하는 최대 인원 (초과하면 "<가장 최근 2명> 외 N명") */
export const CHEER_TOAST_MAX_NAMES = 3;
/** "외 N명" 형태일 때 이름으로 보여주는 가장 최근 인원 수 */
export const CHEER_TOAST_OVERFLOW_NAMES = 2;

// ─────────────── 모닥불 채팅 ───────────────

/** 채팅 한 번에 보낼 수 있는 글자 수 (이모지도 1자) */
export const CHAT_MAX_LENGTH = 50;
/** 채팅을 다시 보낼 수 있을 때까지의 시간 */
export const CHAT_SEND_INTERVAL_MS = 2_000;
/** 말풍선이 떠 있는 시간 */
export const CHAT_BUBBLE_MS = 5_000;

/** 팀원 모집 핀: 중부대학교 건물 문 바로 앞 계단 위 평평한 바닥 (배경 이미지 가로·세로 대비 %, 좌석 좌표와 같은 방식). 핀의 뾰족한 끝이 이 지점 */
export const PLAZA_RECRUIT_PIN = { x: 83.5, y: 39 } as const;
