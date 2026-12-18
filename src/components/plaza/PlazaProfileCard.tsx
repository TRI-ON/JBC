"use client";

import {
  PLAZA_STATUS_MAP,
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

/** 캐릭터를 눌렀을 때 머리 위에 뜨는 프로필 카드 (위치/크기는 부모가 정함) */
export default function PlazaProfileCard({
  user,
  isMe,
  cooldownSec,
  justSent,
  onCheer,
}: Props) {
  const status = user.status ? PLAZA_STATUS_MAP[user.status] : null;
  const department = user.department?.trim() || null;
  const cooling = cooldownSec > 0;

  return (
    <div
      role="group"
      aria-label={`${user.nickname} 프로필`}
      className="flex min-w-[9em] flex-col items-center gap-[0.4em] rounded-lg px-[0.9em] py-[0.7em] text-white shadow-lg backdrop-blur"
      style={{ background: UI_CARD_BG }}
    >
      <div className="flex flex-col items-center leading-tight">
        <span className="flex items-center gap-[0.3em] font-semibold">
          {status && (
            <>
              <span aria-hidden className="leading-none">
                {status.icon}
              </span>
              <span className="sr-only">{status.label}</span>
            </>
          )}
          {user.nickname}
        </span>
        {department && (
          <span className="text-[0.85em] opacity-85">{department}</span>
        )}
      </div>
      {!isMe && (
        <>
          <button
            type="button"
            disabled={cooling}
            onClick={onCheer}
            className="rounded-full px-[0.9em] py-[0.35em] font-medium transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:brightness-100"
            style={{ background: UI_ACCENT, color: UI_ACCENT_TEXT }}
          >
            {cooling ? `🍠 ${cooldownSec}초 후 다시` : "🍠 군고구마 건네기"}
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
    </div>
  );
}
