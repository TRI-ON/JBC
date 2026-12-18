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
  icon: string;
}> = [
  { value: "status1", label: "상태1", icon: "🟢" },
  { value: "status2", label: "상태2", icon: "🟡" },
  { value: "status3", label: "상태3", icon: "🔴" },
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
export const SHADOW_OPACITY = 0.45;
export const SHADOW_WIDTH_RATIO = 0.9;
export const SHADOW_ASPECT = 0.28;

/** 조명: 모닥불에서 이 거리(배경 가로 대비 %) 이상 멀면 완전 밤 톤 */
export const LIGHT_RADIUS_PERCENT = 30;
/** 모닥불 바로 옆 / 멀리 있을 때의 밝기 (1 = 원본) */
export const LIGHT_BRIGHTNESS_NEAR = 1.05;
export const LIGHT_BRIGHTNESS_FAR = 0.72;
/** 모닥불 바로 옆에서의 주황빛 세기 (sepia 0~1, saturate 추가분) */
export const LIGHT_WARM_SEPIA = 0.45;
export const LIGHT_WARM_SATURATE = 0.6;

/** 이름표 글자 크기 (배경 가로 대비 %, 원근 배율 1.0 기준) */
export const LABEL_FONT_CQW = 0.72;
/** 이름표가 원근 배율을 따라가는 정도 (0 = 항상 같은 크기, 1 = 캐릭터와 동일) */
export const LABEL_PERSPECTIVE_FACTOR = 0.5;
