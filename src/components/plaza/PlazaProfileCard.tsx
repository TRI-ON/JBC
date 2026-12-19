"use client";

import type { CSSProperties } from "react";

import {
  ANIM_CARD_POP_MS,
  CARD_BLUR_PX,
  CARD_RADIUS_EM,
  CARD_TAIL_HEIGHT_EM,
  CARD_TAIL_WIDTH_EM,
  CHEER_ICON_SIZE_EM,
  UI_ACCENT,
  UI_ACCENT_TEXT,
  UI_CARD_BG,
} from "@/constants/plaza";
import { CHEER_SENT_MESSAGE } from "@/lib/plaza/formatCheer";
import type { PlazaUser } from "@/types/plaza";

interface Props {
  user: PlazaUser;
  isMe: boolean;
  /** 쿨다운 남은 초 (0이면 보낼 수 있음) */
  cooldownSec: number;
  /** 방금 보냈음: 확인 문구 표시 */
  justSent: boolean;
  onCheer: () => void;
}

/** 카드에 보여줄 내용이 있는지: 학과가 있거나, 응원 버튼을 보여줄 수 있는(남의) 캐릭터 */
export function hasProfileCardContent(user: PlazaUser, isMe: boolean) {
  return !isMe || Boolean(user.department?.trim());
}

/**
 * 캐릭터를 눌렀을 때 머리 위에 뜨는 프로필 카드 (위치/크기는 부모가 정함).
 * 닉네임·상태 아이콘은 아래 이름표에 이미 있어서 카드에는 넣지 않음
 */
export default function PlazaProfileCard({
  user,
  isMe,
  cooldownSec,
  justSent,
  onCheer,
}: Props) {
  const department = user.department?.trim() || null;
  const cooling = cooldownSec > 0;

  return (
    <div
      role="group"
      aria-label={`${user.nickname} 프로필`}
      className="plaza-pop relative flex min-w-[9em] flex-col items-center gap-[0.4em] px-[0.9em] py-[0.6em] text-white shadow-lg"
      style={{
        background: UI_CARD_BG,
        borderRadius: `${CARD_RADIUS_EM}em`,
        backdropFilter: `blur(${CARD_BLUR_PX}px)`,
        "--plaza-dur": `${ANIM_CARD_POP_MS}ms`,
      } as CSSProperties}
    >
      {department && (
        <span className="text-[0.9em] font-medium leading-tight">
          {department}
        </span>
      )}
      {!isMe && (
        <>
          <button
            type="button"
            // disabled 대신 aria-disabled: 쿨다운이 시작돼도 키보드 포커스를 잃지 않음
            aria-disabled={cooling}
            onClick={() => {
              if (!cooling) onCheer();
            }}
            className="flex items-center gap-[0.3em] rounded-full px-[0.9em] py-[0.35em] font-medium transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white aria-disabled:cursor-not-allowed aria-disabled:opacity-60 aria-disabled:hover:brightness-100"
            style={{ background: UI_ACCENT, color: UI_ACCENT_TEXT }}
          >
            <span
              aria-hidden
              className="leading-none"
              style={{ fontSize: `${CHEER_ICON_SIZE_EM}em` }}
            >
              🍠
            </span>
            {cooling ? `${cooldownSec}초 후 다시` : "군고구마 건네기"}
          </button>
          {justSent && (
            <span
              role="status"
              className="text-[0.85em] leading-tight"
              style={{ color: UI_ACCENT }}
            >
              {CHEER_SENT_MESSAGE}
            </span>
          )}
        </>
      )}
      {/* 말풍선 꼬리: 카드 아래 가운데, 아래 이름표를 가리킴 (카드와 겹치지 않게 바깥에 붙여서 투명도가 겹쳐 진해지지 않음) */}
      <span
        aria-hidden
        className="absolute left-1/2 top-full -translate-x-1/2"
        style={{
          width: `${CARD_TAIL_WIDTH_EM}em`,
          height: `${CARD_TAIL_HEIGHT_EM}em`,
          background: UI_CARD_BG,
          backdropFilter: `blur(${CARD_BLUR_PX}px)`,
          clipPath: "polygon(0 0, 100% 0, 50% 100%)",
        }}
      />
    </div>
  );
}
