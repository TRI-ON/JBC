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

/** 모닥불 중심의 가로 위치 (배경 가로 대비 %) — 모바일 첫 스크롤 위치 기준 */
export const PLAZA_CAMPFIRE_X_PERCENT = 50;

/** 캐릭터 가로 크기 (배경 가로 대비 %) */
export const CHARACTER_WIDTH_PERCENT = 5;

/** 원근감: y=0일 때 / y=100일 때 배율 */
export const PERSPECTIVE_SCALE_MIN = 0.85;
export const PERSPECTIVE_SCALE_MAX = 1.15;
