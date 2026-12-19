"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import Image from "next/image";
import {
  BACKGROUND_BRIGHTNESS,
  CHEER_COOLDOWN_MS,
  CHEER_SENT_NOTICE_MS,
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
import type { PlazaCheer, PlazaStatus, PlazaUser } from "@/types/plaza";
import PlazaCharacter from "./PlazaCharacter";
import PlazaCheerToast from "./PlazaCheerToast";
import { useCheerToast } from "./useCheerToast";
import { hasProfileCardContent } from "./PlazaProfileCard";

interface Props {
  users: PlazaUser[];
  myUserId: string;
  onStatusChange: (status: PlazaStatus) => void;
  /** 🍠 버튼을 눌렀을 때 (실제 전송은 실시간 담당) */
  onCheer: (targetUserId: string) => void;
  /**
   * 나에게 온 응원만 (targetUserId 필터링은 실시간 쪽 책임).
   * 계약: 각 cheer의 id는 고유하고, onCheerShown(id)가 오면 부모가 목록에서 제거해야 함
   */
  cheers: PlazaCheer[];
  /** 토스트 표시가 끝난 응원 id: 부모가 cheers에서 제거 (제거하지 않으면 토스트가 다시 뜸) */
  onCheerShown: (cheerId: string) => void;
}

const SEAT_BY_ID = new Map<string, Seat>(SEATS.map((s) => [s.id, s]));
const { width: BG_W, height: BG_H } = PLAZA_BACKGROUND;

/** 광장 가로 x%가 화면 가운데 오도록 스크롤 (스크롤 범위 안으로 보정) */
function scrollToXPercent(el: HTMLElement, xPercent: number) {
  const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
  const target = (el.scrollWidth * xPercent) / 100 - el.clientWidth / 2;
  el.scrollLeft = Math.min(maxScroll, Math.max(0, target));
}

export default function PlazaScene({
  users,
  myUserId,
  onStatusChange,
  onCheer,
  cheers,
  onCheerShown,
}: Props) {
  const me = users.find((u) => u.userId === myUserId);
  const scrollRef = useRef<HTMLDivElement>(null);

  // 받은 응원 토스트 묶음 (🍠 내려오기·폴짝·김은 토스트 1개당 1번)
  const cheerToast = useCheerToast(cheers, onCheerShown);

  // 열린 프로필 카드 (한 번에 하나). 그 사람이 퇴장하면 렌더 중에 바로 닫음
  const [openUserId, setOpenUserId] = useState<string | null>(null);
  if (openUserId !== null && !users.some((u) => u.userId === openUserId)) {
    setOpenUserId(null);
  }

  // 응원 쿨다운: 받는 사람 userId → 다시 보낼 수 있는 시각(ms).
  // Date.now()는 이벤트 핸들러·타이머 안에서만 사용 (렌더 중 금지)
  const [cooldownUntil, setCooldownUntil] = useState<Record<string, number>>(
    {},
  );
  const [now, setNow] = useState(0);
  const hasCooldown = Object.keys(cooldownUntil).length > 0;
  useEffect(() => {
    if (!hasCooldown) return;
    const timer = setInterval(() => {
      const t = Date.now();
      setNow(t);
      setCooldownUntil((prev) => {
        const entries = Object.entries(prev).filter(([, until]) => until > t);
        return entries.length === Object.keys(prev).length
          ? prev
          : Object.fromEntries(entries);
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [hasCooldown]);

  // 보낼 때 받는 사람 머리 위 🍠 효과용 카운터 (키가 바뀌면 한 번 재생)
  const [sentCount, setSentCount] = useState<Record<string, number>>({});

  const handleCheer = (targetUserId: string) => {
    setSentCount((prev) => ({
      ...prev,
      [targetUserId]: (prev[targetUserId] ?? 0) + 1,
    }));
    const t = Date.now();
    setNow(t);
    setCooldownUntil((prev) => ({
      ...prev,
      [targetUserId]: t + CHEER_COOLDOWN_MS,
    }));
    onCheer(targetUserId);
  };

  // Esc로 카드 닫기 (키보드 포커스가 카드 안에 있었으면 캐릭터 버튼으로 돌려줌)
  useEffect(() => {
    if (openUserId === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpenUserId(null);
      document
        .querySelector<HTMLElement>(`[data-plaza-user="${CSS.escape(openUserId)}"]`)
        ?.focus();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [openUserId]);

  // 가로 스크롤 초기 위치 (스크롤할 폭이 없는 PC는 영향 없음):
  //  1) 내 캐릭터가 아직 없으면 모닥불 기준으로 한 번 맞춤
  //  2) 내 캐릭터가 처음 users에 나타났을 때 한 번만 내 캐릭터 기준으로 맞춤
  //  이후에는 다시 옮기지 않음 (사용자가 직접 스크롤한 위치 유지)
  const mySeatX = me ? SEAT_BY_ID.get(me.seatId)?.x : undefined;
  const didCampfireScroll = useRef(false);
  const didMyScroll = useRef(false);
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el || didMyScroll.current) return;
    if (mySeatX !== undefined) {
      scrollToXPercent(el, mySeatX);
      didMyScroll.current = true;
      didCampfireScroll.current = true;
    } else if (!didCampfireScroll.current) {
      scrollToXPercent(el, PLAZA_CAMPFIRE.x);
      didCampfireScroll.current = true;
    }
  }, [mySeatX]);

  return (
    // 캐릭터·카드 클릭은 stopPropagation하므로 여기까지 온 클릭 = 바깥 클릭 (배경, 하단 상태 버튼 등)
    <div
      className="fixed inset-0 overflow-hidden bg-black"
      onClick={() => setOpenUserId(null)}
    >
      {/* 가로 스크롤 영역 (세로 스크롤 없음). 상태 버튼은 이 영역 밖에 고정 */}
      <div
        ref={scrollRef}
        className="absolute inset-0 isolate overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{ touchAction: "pan-x pinch-zoom" }}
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
            // 모바일에서는 화면보다 넓게(높이 기준 비율로) 그려지므로 렌더 폭에 맞춤
            sizes="(min-aspect-ratio: 1670/942) 100vw, 178vh"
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
            const remainingMs = (cooldownUntil[user.userId] ?? 0) - now;
            return (
              <PlazaCharacter
                key={user.userId}
                user={user}
                seat={seat}
                isMe={user.userId === myUserId}
                cardOpen={openUserId === user.userId}
                // 카드에 보여줄 게 없으면(학과 없는 내 캐릭터) 열지 않고 열린 카드만 닫음
                onToggleCard={() =>
                  setOpenUserId((cur) =>
                    cur === user.userId ||
                    !hasProfileCardContent(user, user.userId === myUserId)
                      ? null
                      : user.userId,
                  )
                }
                cooldownSec={
                  remainingMs > 0 ? Math.ceil(remainingMs / 1000) : 0
                }
                justSent={
                  remainingMs > CHEER_COOLDOWN_MS - CHEER_SENT_NOTICE_MS
                }
                onCheer={() => handleCheer(user.userId)}
                // 내 캐릭터: 지금 토스트가 떠 있는 응원 / 다른 캐릭터: 내가 보낸 횟수
                floatKey={
                  user.userId === myUserId
                    ? (cheerToast.group.length > 0 ? cheerToast.groupKey : null)
                    : (sentCount[user.userId] ?? null)
                }
              />
            );
          })}
        </div>
      </div>

      {/* 받은 응원 토스트 (화면 위쪽 가운데 고정) */}
      <PlazaCheerToast
        group={cheerToast.group}
        groupKey={cheerToast.groupKey}
        leaving={cheerToast.leaving}
      />

      {/* 하단 상태 버튼 (스크롤과 무관하게 화면 하단 고정) */}
      <div className="absolute inset-x-0 bottom-0 z-[10000] flex justify-center gap-2 max-[389px]:gap-1.5 max-[339px]:gap-1 px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
        {PLAZA_STATUS_OPTIONS.map((opt) => {
          const active = me?.status === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              aria-pressed={active}
              onClick={() => onStatusChange(opt.value)}
              className="flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2.5 text-base max-[389px]:px-3 max-[389px]:text-[15px] max-[339px]:gap-1 max-[339px]:px-2 max-[339px]:text-[clamp(11px,4.2vw,15px)] font-medium text-white backdrop-blur transition hover:brightness-110"
              style={{
                background: active ? UI_ACCENT : UI_BUTTON_BG,
                color: active ? UI_ACCENT_TEXT : undefined,
              }}
            >
              <span aria-hidden>{opt.icon}</span>
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
