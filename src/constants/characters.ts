import type { Seat } from "./seats";

/** 캐릭터 스프라이트 경로 (원본 픽셀 크기 포함). 경로는 이 파일에서만 관리 */
export interface CharacterSprite {
  src: string;
  width: number;
  height: number;
  /** 자리 좌표가 닿는 세로 위치 (스프라이트 위에서 아래로 0~1). 서 있기=발밑(1), 앉기=엉덩이 */
  anchorY: number;
}

export const CHARACTER_SPRITES = {
  standFront: {
    src: "/sprites/chars/char_stand_front.png",
    width: 177,
    height: 328,
    anchorY: 1,
  },
  sitFront: {
    src: "/sprites/chars/char_sit_front.png",
    width: 175,
    height: 313,
    anchorY: 0.9,
  },
  sitBack: {
    src: "/sprites/chars/char_sit_back.png",
    width: 206,
    height: 303,
    anchorY: 0.9,
  },
} as const satisfies Record<string, CharacterSprite>;

/** 크기 기준이 되는 서 있는 스프라이트의 원본 높이 (앉기 스프라이트도 같은 픽셀 비율로 그림) */
export const CHARACTER_REFERENCE_HEIGHT = CHARACTER_SPRITES.standFront.height;

export function getCharacterSprite(seat: Seat): CharacterSprite {
  if (seat.type === "spawn") return CHARACTER_SPRITES.standFront;
  return seat.facing === "front"
    ? CHARACTER_SPRITES.sitFront
    : CHARACTER_SPRITES.sitBack;
}
