"use client";

import { useLayoutEffect, useRef, type CSSProperties } from "react";
import Image from "next/image";
import {
  BACKGROUND_BRIGHTNESS,
  BACKGROUND_SATURATE,
  PLAZA_BACKGROUND,
  UI_ACCENT,
  UI_ACCENT_TEXT,
  UI_BUTTON_BG,
  SPOTLIGHT_CLEAR_CQW,
  SPOTLIGHT_FADE_CQW,
  SPOTLIGHT_STRENGTH,
  VIGNETTE_CLEAR_PERCENT,
  VIGNETTE_STRENGTH,
  PLAZA_CAMPFIRE,
  PLAZA_STATUS_OPTIONS,
} from "@/constants/plaza";
import { SEATS, type Seat } from "@/constants/seats";
import type { PlazaStatus, PlazaUser } from "@/types/plaza";
import PlazaCharacter from "./PlazaCharacter";

interface Props {
  users: PlazaUser[];
  myUserId: string;
  onStatusChange: (status: PlazaStatus) => void;
}

const SEAT_BY_ID = new Map<string, Seat>(SEATS.map((s) => [s.id, s]));
const { width: BG_W, height: BG_H } = PLAZA_BACKGROUND;

export default function PlazaScene({ users, myUserId, onStatusChange }: Props) {
  const me = users.find((u) => u.userId === myUserId);
  const scrollRef = useRef<HTMLDivElement>(null);

  // 처음 열면 모닥불이 화면 가운데 오도록 가로 스크롤 위치 맞추기
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollLeft =
      (el.scrollWidth * PLAZA_CAMPFIRE.x) / 100 - el.clientWidth / 2;
  }, []);

  return (
    <div className="fixed inset-0 overflow-hidden bg-black">
      {/* 가로 스크롤 영역 (세로 스크롤 없음). 상태 버튼은 이 영역 밖에 고정 */}
      <div
        ref={scrollRef}
        className="absolute inset-0 overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{ touchAction: "pan-x" }}
      >
        {/* 배경과 같은 비율의 래퍼: 높이는 화면에 맞추되, 비율상 화면보다 넓으면
            가로 스크롤. PC처럼 더 넓은 화면은 가로를 꽉 채우고 세로는 가운데 기준으로 잘림.
            캐릭터 좌표(%)가 배경과 항상 같은 지점에 붙음 */}
        <div
          className="relative shrink-0"
          style={
            {
              "--plaza-w": `max(100vw, calc(100dvh * ${BG_W} / ${BG_H}))`,
              width: "var(--plaza-w)",
              aspectRatio: `${BG_W} / ${BG_H}`,
              top: `calc((100dvh - var(--plaza-w) * ${BG_H} / ${BG_W}) / 2)`,
              containerType: "inline-size",
            } as CSSProperties
          }
        >
          <Image
            src={PLAZA_BACKGROUND.src}
            alt="모닥불 광장"
            fill
            priority
            sizes="100vw"
            draggable={false}
            className="select-none object-cover"
            style={{
              filter: `saturate(${BACKGROUND_SATURATE}) brightness(${BACKGROUND_BRIGHTNESS})`,
            }}
          />
          {/* 어둠 오버레이 (배경에만 적용: 캐릭터보다 아래 레이어) */}
          {/* 1) 모닥불 스포트라이트: 모닥불 주변은 투명, 멀어질수록 어둡게 */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{
              background: `radial-gradient(circle at ${PLAZA_CAMPFIRE.x}% ${PLAZA_CAMPFIRE.y}%, transparent ${SPOTLIGHT_CLEAR_CQW}cqw, rgba(0,0,0,${SPOTLIGHT_STRENGTH}) ${SPOTLIGHT_FADE_CQW}cqw)`,
            }}
          />
          {/* 2) 화면 가장자리 비네트: 가로 스크롤에도 화면 가장자리에 머물도록 sticky */}
          <div
            aria-hidden
            className="pointer-events-none sticky left-0 z-[1] h-0"
            style={{ width: "100vw" }}
          >
            <div
              className="absolute left-0 w-screen h-dvh"
              style={{
                top: `calc((var(--plaza-w) * ${BG_H} / ${BG_W} - 100dvh) / 2)`,
                background: `radial-gradient(ellipse at center, transparent ${VIGNETTE_CLEAR_PERCENT}%, rgba(0,0,0,${VIGNETTE_STRENGTH}) 100%)`,
              }}
            />
          </div>
          {users.map((user) => {
            const seat = SEAT_BY_ID.get(user.seatId);
            if (!seat) return null;
            return (
              <PlazaCharacter
                key={user.userId}
                user={user}
                seat={seat}
                isMe={user.userId === myUserId}
              />
            );
          })}
        </div>
      </div>

      {/* 하단 상태 버튼 (스크롤과 무관하게 화면 하단 고정) */}
      <div className="absolute inset-x-0 bottom-0 z-[10000] flex justify-center gap-2 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
        {PLAZA_STATUS_OPTIONS.map((opt) => {
          const active = me?.status === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              aria-pressed={active}
              onClick={() => onStatusChange(opt.value)}
              className="flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium text-white backdrop-blur transition hover:brightness-110"
              style={{
                background: active ? UI_ACCENT : UI_BUTTON_BG,
                color: active ? UI_ACCENT_TEXT : undefined,
              }}
            >
              <span style={{ color: opt.color }}>{opt.icon}</span>
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
