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
export const CHALK_CARD = "rounded-xl border border-[#f4f1e6]/30 bg-[#f4f1e6]/[0.04]";

/** 분필선 작은 배지 */
export const CHALK_BADGE =
  "rounded-full border border-[#f4f1e6]/35 px-2 py-0.5 text-[11px] font-medium text-[#f4f1e6]/85 lg:text-xs";

/** 주 버튼: 크림·금색 그라데이션 */
export const CHALK_BUTTON_PRIMARY =
  "rounded-lg bg-gradient-to-r from-(--login-cream) via-(--login-gold) to-(--login-gold-deep) font-semibold text-[#2a1d0b] shadow-md shadow-black/30 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50";

/** 보조 버튼: 분필선 테두리 */
export const CHALK_BUTTON_SECONDARY =
  "rounded-lg border border-[#f4f1e6]/40 font-medium text-[#f4f1e6] transition hover:bg-[#f4f1e6]/10 disabled:cursor-not-allowed disabled:opacity-50";

/** 입력창: 칠판 위 반투명 */
export const CHALK_INPUT =
  "w-full rounded-lg border border-[#f4f1e6]/30 bg-[#f4f1e6]/[0.06] px-3 py-2 text-sm text-[#f4f1e6] outline-none transition placeholder:text-[#f4f1e6]/40 focus:border-(--login-gold)/70 focus:bg-[#f4f1e6]/10 lg:text-base";

/** 오류 안내 */
export const CHALK_ERROR =
  "rounded-lg border border-[#ffb4a8]/50 bg-[#ffb4a8]/10 px-3 py-2 text-xs text-[#ffd2ca] lg:text-sm";

/** 칠판 큰 제목·팀 이름용 손글씨체 (Gaegu 700, layout.tsx에서 불러옴) */
export const CHALK_TITLE_FONT = "font-(family-name:--font-gaegu) font-bold";
