// ─────────────── 화면 모서리 버튼 공통 스타일 (광장·모집판·팀플 방) ───────────────
// 기준: 모집판의 "‹ 광장으로" 버튼 (살짝 둥근 네모, 반투명 어두운 배경, 흐림, 크림색 글씨)
// 높이·글씨 크기·여백을 고정값으로 둬서 어느 화면에서나 똑같이 보이게 함

/** 모서리 버튼 모양: 폰은 높이 40px·글씨 15px, 큰 화면(lg)은 한 단계 크게 44px·16px */
export const CORNER_BUTTON =
  "inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg bg-black/35 px-3.5 text-[15px] font-medium lg:h-11 lg:px-4 lg:text-base leading-none text-[#f4f1e6] backdrop-blur-sm transition hover:bg-black/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f4f1e6]";

/** 정보 표시용 (누르는 게 아님): 배경은 더 투명, 글씨는 살짝 흐리게 */
export const CORNER_INFO =
  "inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-lg bg-black/20 px-3.5 text-[15px] font-medium lg:h-11 lg:px-4 lg:text-base leading-none text-[#f4f1e6]/75 backdrop-blur-sm";

/** 화면 가장자리 여백 (좌·우·위 모두 12px, 위쪽은 노치 안전영역 반영) */
export const CORNER_TOP = "top-[max(0.75rem,env(safe-area-inset-top))]";
export const CORNER_LEFT = "left-3";
export const CORNER_RIGHT = "right-3";

/** 금색 포인트 (사람 아이콘 등) */
export const CORNER_GOLD = "#f3d79a";
