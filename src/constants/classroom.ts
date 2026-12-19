export const CLASSROOM_BACKGROUND = {
  src: "/sprites/bg/classroom.webp",
  width: 1671,
  height: 941,
} as const;

/** 이미지 가로:세로 비율 (1671:941) */
export const CLASSROOM_ASPECT_RATIO =
  CLASSROOM_BACKGROUND.width / CLASSROOM_BACKGROUND.height;

/** 칠판 영역. 이미지 전체 크기 대비 비율(%) */
export const CLASSROOM_BOARD_AREA = {
  left: 24.4,
  top: 24.8,
  width: 63,
  height: 43.5,
} as const;

// ─────────────── 칠판 위 공통 Tailwind 클래스 (전체 문자열이어야 Tailwind가 인식함) ───────────────
// 분필색 #f4f1e6, 버튼은 로그인 화면과 같은 크림·금색 그라데이션(globals.css --login-* 변수)

/** 분필 글자색 */
export const CHALK_TEXT = "text-[#f4f1e6]";
/** 흐린 분필 글자 (보조 설명) */
export const CHALK_TEXT_DIM = "text-[#f4f1e6]/65";

/** 반투명 분필선 테두리 카드 */
export const CHALK_CARD = "chalk-border rounded-xl bg-[#f4f1e6]/[0.04]";

/** 분필선 작은 배지 */
export const CHALK_BADGE =
  "chalk-border rounded-full px-3 py-1 text-[0.9rem] font-medium text-[#f4f1e6]/85 lg:text-xs";

/** 주 버튼: 크림·금색 그라데이션 */
export const CHALK_BUTTON_PRIMARY =
  "rounded-lg bg-gradient-to-r from-(--login-cream) via-(--login-gold) to-(--login-gold-deep) font-semibold text-[#2a1d0b] shadow-md shadow-black/30 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50";

/** 보조 버튼: 분필선 테두리 */
export const CHALK_BUTTON_SECONDARY =
  "chalk-border rounded-lg font-medium text-[#f4f1e6] transition hover:bg-[#f4f1e6]/10 disabled:cursor-not-allowed disabled:opacity-50";

/** 입력창: 칠판 위 반투명 */
export const CHALK_INPUT =
  "w-full rounded-lg border border-[#f4f1e6]/30 bg-[#f4f1e6]/[0.06] px-3 py-2 text-sm text-[#f4f1e6] outline-none transition placeholder:text-[#f4f1e6]/40 focus:border-(--login-gold)/70 focus:bg-[#f4f1e6]/10 lg:text-base";

/** 오류 안내 */
export const CHALK_ERROR =
  "rounded-lg border border-[#ffb4a8]/50 bg-[#ffb4a8]/10 px-3 py-2 text-xs text-[#ffd2ca] lg:text-sm";

/** 금색 분필 테두리 + 금색 글씨 버튼 (속 채움 없음) */
export const CHALK_BUTTON_GOLD_OUTLINE =
  "chalk-border chalk-border-gold rounded-lg font-semibold text-(--login-gold) transition hover:bg-(--login-gold)/10 disabled:cursor-not-allowed disabled:opacity-50";

/** 상태 태그: 모집중 = 노란 분필 칠, 마감 = 회색 분필 칠 */
export const CHALK_TAG_OPEN =
  "chalk-fill [--chalk-fill:#f2d56b] rounded-full px-3.5 py-1 text-[0.9rem] font-bold text-[#2a2410] lg:text-xs";
export const CHALK_TAG_CLOSED =
  "chalk-fill [--chalk-fill:#aeb3ad] rounded-full px-3.5 py-1 text-[0.9rem] font-bold text-[#222622] lg:text-xs";

/** 분필로 문질러 칠한 크림·금색 버튼 (배경만 노이즈 마스크, 글씨는 선명) */
export const CHALK_BUTTON_FILL =
  "chalk-fill [--chalk-fill:linear-gradient(to_right,var(--login-cream),var(--login-gold),var(--login-gold-deep))] rounded-lg font-semibold text-[#2a1d0b] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50";

/** 오류 안내 글씨 (칠판 위 연한 붉은색) */
export const CHALK_ERROR_TEXT = "text-[#ffd2ca]";

/** 흐린 분필 점선 테두리 버튼 (평소 / 삭제 아이콘처럼 조용한 버튼). 호버 색은 쓰는 쪽에서 */
export const CHALK_BUTTON_DASHED =
  "rounded-lg border border-dashed border-[#f4f1e6]/35 text-[#f4f1e6]/65 transition hover:bg-[#f4f1e6]/10 disabled:cursor-not-allowed disabled:opacity-50";

/** 위험 동작 버튼: 붉은 분필 칠 (삭제하기) */
export const CHALK_BUTTON_DANGER =
  "chalk-fill [--chalk-fill:#c9644f] rounded-lg font-semibold text-[#fff3ee] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50";

/** 붉은빛 포인트 (삭제 호버 등) */
export const CHALK_DANGER_TINT = "#ffb4a0";
