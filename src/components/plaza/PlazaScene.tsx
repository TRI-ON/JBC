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
  CHAT_MAX_LENGTH,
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
  PLAZA_RECRUIT_PIN,
} from "@/constants/plaza";
import { SEATS, type Seat } from "@/constants/seats";
import type { PlazaChat } from "@/hooks/usePlazaPresence";
import type { PlazaCheer, PlazaStatus, PlazaUser } from "@/types/plaza";
import PlazaCharacter from "./PlazaCharacter";
import PlazaCheerToast from "./PlazaCheerToast";
import { useCheerToast } from "./useCheerToast";
import { useChatBubbles } from "./useChatBubbles";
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
  /** 빈 벤치를 눌렀을 때 */
  onClaimBench: (seatId: Seat["id"]) => void;
  /** 일어나기 버튼 */
  onStandUp: () => void;
  /**
   * 화면에 띄울 채팅 (내 것 포함). text가 null이면 운동장에서 보는 "말하는 중" 표시.
   * 계약: onChatShown(id)가 오면 부모가 목록에서 제거
   */
  chats: PlazaChat[];
  onChatShown: (chatId: string) => void;
  /** 채팅 보내기. 성공하면 true (실패하면 입력창 글을 그대로 둠) */
  onSendChat: (text: string) => boolean;
  /** 모닥불 채팅에 연결됨 (false면 입력창 안내 문구만 바뀜) */
  canChat: boolean;
  /** 위치 핀(팀원 모집)을 눌렀을 때 (모집판으로 이동) */
  onGoRecruit?: () => void;
}

const SEAT_BY_ID = new Map<string, Seat>(SEATS.map((s) => [s.id, s]));
const BENCH_SEATS = SEATS.filter((s) => s.type === "bench");
/** 운동장에서 보는 다른 사람의 채팅 (내용 없이 말하는 중 표시) */
const CHAT_HIDDEN_TEXT = "💬 …";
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
  onClaimBench,
  onStandUp,
  chats,
  onChatShown,
  onSendChat,
  canChat,
  onGoRecruit,
}: Props) {
  const me = users.find((u) => u.userId === myUserId);
  const scrollRef = useRef<HTMLDivElement>(null);
  const mySeat = me ? SEAT_BY_ID.get(me.seatId) : undefined;
  const onBench = mySeat?.type === "bench";

  // 말풍선: 한 사람당 최신 1개
  const bubbles = useChatBubbles(chats, onChatShown);

  // 채팅 입력: 보내기에 성공했을 때만 비움
  const [draft, setDraft] = useState("");
  const handleSendChat = () => {
    if (onSendChat(draft)) setDraft("");
  };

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
          {/* 빈 벤치: 운동장에 있을 때만 바닥에 점선 타원(자리 표시). 누르면 앉기 */}
          {me &&
            !onBench &&
            BENCH_SEATS.filter((b) => !users.some((u) => u.seatId === b.id)).map(
              (bench) => (
                <button
                  key={bench.id}
                  type="button"
                  aria-label="벤치에 앉기"
                  onClick={(e) => {
                    e.stopPropagation();
                    onClaimBench(bench.id);
                  }}
                  className="group absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer p-[0.4em] outline-none"
                  style={{
                    left: `${bench.x}%`,
                    top: `${bench.y}%`,
                    fontSize: "max(11px, 0.9cqw)",
                    zIndex: Math.round(bench.y * 20) - 2,
                  }}
                >
                  <span
                    aria-hidden
                    className="block h-[2.6em] w-[7.2em] rounded-[50%] border-2 border-dashed border-[#fff3d6]/50 shadow-[0_0_5px_rgba(255,243,214,0.25),inset_0_0_0_1px_rgba(0,0,0,0.12)] transition duration-200 group-hover:border-[#fff3d6] group-hover:bg-[#fff3d6]/10 group-hover:shadow-[0_0_14px_3px_rgba(255,243,214,0.45)] group-focus-visible:border-[#fff3d6] group-focus-visible:shadow-[0_0_14px_3px_rgba(255,243,214,0.45)]"
                  />
                  <span
                    aria-hidden
                    className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-black/55 px-[0.6em] py-[0.15em] font-medium text-[#fff3d6] opacity-0 backdrop-blur-sm transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100"
                  >
                    여기 앉기
                  </span>
                </button>
              ),
            )}
          {/* 위치 핀: 중부대학교 건물 입구 앞. 누르면 모집판으로 */}
          {onGoRecruit && (
            <button
              type="button"
              aria-label="팀원 모집으로 가기"
              onClick={(e) => {
                e.stopPropagation();
                onGoRecruit();
              }}
              className="group absolute -translate-x-1/2 -translate-y-full cursor-pointer outline-none"
              style={{
                left: `${PLAZA_RECRUIT_PIN.x}%`,
                top: `${PLAZA_RECRUIT_PIN.y}%`,
                fontSize: "max(14px, 1.05cqw)",
                zIndex: Math.round(PLAZA_RECRUIT_PIN.y * 20),
              }}
            >
              {/* 호버·포커스 때 위에 뜨는 안내 */}
              <span
                aria-hidden
                className="pointer-events-none absolute bottom-full left-1/2 mb-[0.5em] -translate-x-1/2 whitespace-nowrap rounded-lg bg-black/45 px-[0.9em] py-[0.45em] text-[1.15em] font-medium text-[#f4f1e6] opacity-0 backdrop-blur-sm transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100"
              >
                팀원 모집 ›
              </span>
              {/* 발밑 금빛 타원 그림자 (핀이 튀어도 제자리) */}
              <span
                aria-hidden
                className="absolute bottom-0 left-1/2 h-[0.5em] w-[1.6em] -translate-x-1/2 translate-y-1/2 rounded-[50%] bg-[#d9ac5c]/55 blur-[1.5px]"
              />
              {/* 물방울 핀 (위아래로 천천히 통통) */}
              <svg
                aria-hidden
                viewBox="0 0 24 32"
                className="plaza-pin-bob relative block h-[1.7em] w-[1.3em] overflow-visible transition duration-200 [filter:drop-shadow(0_0_4px_rgba(217,172,92,0.7))] group-hover:[filter:drop-shadow(0_0_7px_rgba(243,215,154,0.95))] group-focus-visible:[filter:drop-shadow(0_0_7px_rgba(243,215,154,0.95))]"
              >
                <defs>
                  <linearGradient id="plaza-pin-grad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#fff3d6" />
                    <stop offset="0.75" stopColor="#d9ac5c" />
                  </linearGradient>
                </defs>
                <path
                  d="M12 31C12 31 2 19.5 2 11.5a10 10 0 0 1 20 0C22 19.5 12 31 12 31z"
                  fill="url(#plaza-pin-grad)"
                />
                <circle cx="12" cy="11.5" r="3.6" fill="#2a1d0c" />
              </svg>
            </button>
          )}
          {users.map((user) => {
            const seat = SEAT_BY_ID.get(user.seatId);
            if (!seat) return null;
            const remainingMs = (cooldownUntil[user.userId] ?? 0) - now;
            const chat = bubbles.get(user.userId);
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
                bubble={chat ? (chat.text ?? CHAT_HIDDEN_TEXT) : null}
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

      {/* 하단 (스크롤과 무관하게 화면 하단 고정): 벤치에 앉았을 때만 채팅 입력, 그 아래 상태 버튼 */}
      <div className="absolute inset-x-0 bottom-0 z-[10000] flex flex-col items-center gap-2 px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
      {onBench && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendChat();
          }}
          className="flex w-full max-w-md items-center gap-1.5"
        >
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={CHAT_MAX_LENGTH}
            enterKeyHint="send"
            aria-label="모닥불 채팅"
            placeholder={canChat ? "모닥불에 한마디" : "채팅에 연결하는 중…"}
            className="min-h-11 min-w-0 flex-1 rounded-lg px-4 text-base text-white placeholder:text-white/60 backdrop-blur outline-none"
            style={{ background: UI_BUTTON_BG }}
          />
          <button
            type="submit"
            className="min-h-11 shrink-0 rounded-lg px-4 font-medium"
            style={{ background: UI_ACCENT, color: UI_ACCENT_TEXT }}
          >
            보내기
          </button>
          <button
            type="button"
            onClick={onStandUp}
            className="min-h-11 shrink-0 rounded-lg px-3 font-medium text-white backdrop-blur"
            style={{ background: UI_BUTTON_BG }}
          >
            일어나기
          </button>
        </form>
      )}
      <div className="flex justify-center gap-2 max-[389px]:gap-1.5 max-[339px]:gap-1">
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
                background: UI_BUTTON_BG,
                // 선택된 상태: 금색 테두리(안쪽 선, 크기 변화 없음) + 금색 글씨
                color: active ? "#f3d79a" : undefined,
                boxShadow: active ? "inset 0 0 0 1.5px #f3d79a" : undefined,
              }}
            >
              <span aria-hidden>{opt.icon}</span>
              {opt.label}
            </button>
          );
        })}
      </div>
      </div>
    </div>
  );
}
