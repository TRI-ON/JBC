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
