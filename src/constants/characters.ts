import type { Seat } from "./seats";

/** 캐릭터 스프라이트 경로 (원본 픽셀 크기 포함). 경로는 이 파일에서만 관리 */
export interface CharacterSprite {
  src: string;
  width: number;
  height: number;
}

export const CHARACTER_SPRITES = {
  standFront: {
    src: "/sprites/chars/char_stand_front.png",
    width: 177,
    height: 328,
  },
  sitFront: {
    src: "/sprites/chars/char_sit_front.png",
    width: 175,
    height: 313,
  },
  sitBack: {
    src: "/sprites/chars/char_sit_back.png",
    width: 206,
    height: 303,
  },
} as const satisfies Record<string, CharacterSprite>;

export function getCharacterSprite(seat: Seat): CharacterSprite {
  if (seat.type === "spawn") return CHARACTER_SPRITES.standFront;
  return seat.facing === "front"
    ? CHARACTER_SPRITES.sitFront
    : CHARACTER_SPRITES.sitBack;
}
