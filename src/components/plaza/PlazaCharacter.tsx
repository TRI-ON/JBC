"use client";

import { useState, type CSSProperties } from "react";
import Image from "next/image";
import {
  CHARACTER_REFERENCE_HEIGHT,
  getCharacterSprite,
} from "@/constants/characters";
import {
  ANIM_CHEER_FLOAT_MS,
  ANIM_DROP_BOUNCE_HEIGHT_EM,
  ANIM_FLOAT_CARD_RISE_EM,
  ANIM_FLOAT_RISE_EM,
  ANIM_FLOAT_CARD_START_EM,
  ANIM_DROP_BOUNCE_MS,
  ANIM_DROP_FADE_IN_MS,
  ANIM_DROP_FADE_OUT_MS,
  ANIM_DROP_HEIGHT_EM,
  ANIM_DROP_LAND_MS,
  ANIM_DROP_MS,
  ANIM_HOP_HEIGHT_RATIO,
  ANIM_HOP_MS,
  ANIM_HOP_SQUASH,
  ANIM_HOP_STRETCH,
  ANIM_STATUS_BOUNCE_MS,
  CARD_TAIL_GAP_EM,
  CARD_TAIL_HEIGHT_EM,
  CHARACTER_HEIGHT_PERCENT,
  LABEL_FONT_CQW,
  LABEL_GAP_CQW,
  LABEL_MIN_FONT_PX,
  MY_ARROW_SIZE_EM,
  MY_RING_GLOW_CQW,
  MY_RING_WIDTH_CQW,
  LABEL_MIN_RATIO,
  LABEL_PERSPECTIVE_FACTOR,
  LIGHT_BRIGHTNESS_FAR,
  LIGHT_BRIGHTNESS_NEAR,
  LIGHT_CONTRAST,
  LIGHT_SATURATE_FAR,
  LIGHT_RADIUS_PERCENT,
  LIGHT_WARM_SATURATE,
  LIGHT_WARM_SEPIA,
  PERSPECTIVE_SCALE_MAX,
  PERSPECTIVE_SCALE_MIN,
  PERSPECTIVE_Y_FAR,
  PERSPECTIVE_Y_NEAR,
  PLAZA_BACKGROUND,
  PLAZA_CAMPFIRE,
  PLAZA_STATUS_MAP,
  PROFILE_CARD_Z_INDEX,
  STEAM_RECEIVE,
  STEAM_SEND,
  SHADOW_ASPECT,
  SHADOW_MAX_OPACITY,
  SHADOW_MIN_OPACITY,
  SHADOW_OPACITY,
  SHADOW_WIDTH_RATIO,
  STATUS_ICON_SIZE_EM,
  UI_ACCENT,
  UI_ACCENT_LABEL_BG,
  UI_ACCENT_TEXT,
  UI_LABEL_BG,
} from "@/constants/plaza";
import type { Seat } from "@/constants/seats";
import type { PlazaUser } from "@/types/plaza";
import PlazaProfileCard from "./PlazaProfileCard";

interface Props {
  user: PlazaUser;
  seat: Seat;
  isMe: boolean;
  /** 프로필 카드가 열려 있는지 (한 번에 하나만 열리도록 부모가 관리) */
  cardOpen: boolean;
  onToggleCard: () => void;
  /** 응원 쿨다운 남은 초 (0이면 보낼 수 있음) */
  cooldownSec: number;
  /** 방금 응원을 보냈음 (확인 문구 표시) */
  justSent: boolean;
  onCheer: () => void;
  /** 머리 위로 🍠이 떠오르는 효과: 값이 바뀔 때마다(키) 한 번 재생. 없으면 없음 */
  floatKey?: string | number | null;
  /** 머리 위 말풍선 글. 없으면 표시 안 함 (프로필 카드가 열려 있으면 카드가 우선) */
  bubble?: string | null;
}

const BG_RATIO = PLAZA_BACKGROUND.height / PLAZA_BACKGROUND.width;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

function perspectiveScale(y: number) {
  const t = clamp01(
    (y - PERSPECTIVE_Y_FAR) / (PERSPECTIVE_Y_NEAR - PERSPECTIVE_Y_FAR),
  );
  return (
    PERSPECTIVE_SCALE_MIN + (PERSPECTIVE_SCALE_MAX - PERSPECTIVE_SCALE_MIN) * t
  );
}

/** 모닥불에 가까울수록 1, LIGHT_RADIUS_PERCENT 이상 멀면 0 */
function fireLight(x: number, y: number) {
  const dx = x - PLAZA_CAMPFIRE.x;
  const dy = (y - PLAZA_CAMPFIRE.y) * BG_RATIO; // 세로 %를 가로 % 단위로 환산
  return clamp01(1 - Math.hypot(dx, dy) / LIGHT_RADIUS_PERCENT);
}

export default function PlazaCharacter({
  user,
  seat,
  isMe,
  cardOpen,
  onToggleCard,
  cooldownSec,
  justSent,
  onCheer,
  floatKey,
  bubble,
}: Props) {
  const sprite = getCharacterSprite(seat);
  const scale = perspectiveScale(seat.y);
  const light = fireLight(seat.x, seat.y);
  const status = user.status ? PLAZA_STATUS_MAP[user.status] : null;
  const department = user.department?.trim() || null;
  // 학과 미리보기: PC는 마우스 올리면, 키보드는 포커스 시. 누르면 프로필 카드가 열림
  // (카드에 학과가 있으므로 카드가 열려 있으면 이름표의 학과는 숨김)
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const showDepartment =
    (hovered || focused) && department !== null && !cardOpen;
  const hoverHandlers = {
    onPointerEnter: (e: React.PointerEvent) => {
      if (e.pointerType === "mouse") setHovered(true);
    },
    onPointerLeave: (e: React.PointerEvent) => {
      if (e.pointerType === "mouse") setHovered(false);
    },
    onClick: (e: React.MouseEvent) => {
      e.stopPropagation(); // 배경 클릭(카드 닫기)으로 전파되지 않게
      onToggleCard();
    },
    // 키보드 포커스일 때만 표시 (마우스 클릭 포커스는 제외)
    onFocus: (e: React.FocusEvent<HTMLButtonElement>) => {
      if (e.currentTarget.matches(":focus-visible")) setFocused(true);
    },
    onBlur: () => setFocused(false),
  };

  // 단위: cqw (= 광장 래퍼 가로의 1%). 래퍼가 container라서 배경과 함께 커지고 작아짐
  const pxPerSpriteUnit =
    ((CHARACTER_HEIGHT_PERCENT * BG_RATIO) / CHARACTER_REFERENCE_HEIGHT) *
    scale;
  const w = sprite.width * pxPerSpriteUnit;
  const h = sprite.height * pxPerSpriteUnit;
  const top = -sprite.anchorY * h; // 스프라이트 윗변의 앵커 기준 위치
  const feetY = (1 - sprite.anchorY) * h; // 스프라이트 아랫변의 앵커 기준 위치

  const brightness =
    LIGHT_BRIGHTNESS_FAR +
    (LIGHT_BRIGHTNESS_NEAR - LIGHT_BRIGHTNESS_FAR) * light;
  const filter = `brightness(${brightness.toFixed(3)}) sepia(${(
    light * LIGHT_WARM_SEPIA
  ).toFixed(
    3,
  )}) saturate(${(LIGHT_SATURATE_FAR + light * LIGHT_WARM_SATURATE).toFixed(3)}) contrast(${LIGHT_CONTRAST})`;

  const shadowW = w * SHADOW_WIDTH_RATIO;
  const shadowOpacity = Math.min(
    SHADOW_MAX_OPACITY,
    Math.max(SHADOW_MIN_OPACITY, SHADOW_OPACITY * scale),
  );
  const labelFont =
    LABEL_FONT_CQW *
    Math.max(LABEL_MIN_RATIO, 1 + (scale - 1) * LABEL_PERSPECTIVE_FACTOR);
  const z = Math.round(seat.y * 20); // 20배: 이름표가 z+1이라 다음 캐릭터와 안 겹치게

  // 김: 보낼 때(상대 머리 위)는 은은하게, 받을 때(내 머리 위)는 풍성하게
  const steam = isMe ? STEAM_RECEIVE : STEAM_SEND;

  // 내 캐릭터가 응원을 받을 때(🍠 효과 키가 새로 바뀔 때)만 한 번 폴짝. 보낼 때 상대 캐릭터는 폴짝 없음
  const [prevFloatKey, setPrevFloatKey] = useState(floatKey);
  const [hopCount, setHopCount] = useState(0);
  // 재생이 끝난 🍠 효과 key (카드를 여닫아도 같은 key는 다시 재생하지 않음)
  const [donePlayedKey, setDonePlayedKey] = useState<string | number | null>(
    null,
  );
  if (prevFloatKey !== floatKey) {
    setPrevFloatKey(floatKey);
    if (isMe && floatKey != null) setHopCount((c) => c + 1);
  }
  const hopParity = hopCount === 0 ? "" : hopCount % 2 ? "a" : "b";

  // 내 상태가 바뀌면 이름표 아이콘이 한 번 통 튐 (처음 나타날 때는 제외)
  const [prevStatus, setPrevStatus] = useState(user.status);
  const [bounceKey, setBounceKey] = useState(0);
  if (prevStatus !== user.status) {
    setPrevStatus(user.status);
    if (isMe) setBounceKey((k) => k + 1);
  }

  // 이름표 본체(내 표시 ▼ + 이름표 상자). 프로필 카드 위치를 잡는 보이지 않는 복제에도 같이 씀
  const labelBody = (
    <>
      {isMe && (
        <span
          className="mb-[0.1em] leading-none animate-bounce"
          style={{
            color: UI_ACCENT,
            fontSize: `${MY_ARROW_SIZE_EM}em`,
            textShadow: `0 0 0.35em ${UI_ACCENT}, 0 0.05em 0.1em rgba(0,0,0,0.5)`,
          }}
        >
          ▼
        </span>
      )}
      <span
        className="flex flex-col items-center rounded-md px-[0.6em] py-[0.25em] text-white group-focus-visible:ring-1 group-focus-visible:ring-white/60"
        style={{ background: isMe ? UI_ACCENT_LABEL_BG : UI_LABEL_BG }}
      >
        <span className="flex items-center gap-[0.3em] font-semibold leading-tight">
          {status && (
            <>
              <span
                key={bounceKey}
                aria-hidden
                className={`shrink-0 leading-none ${bounceKey > 0 ? "plaza-icon-bounce" : ""}`}
                style={
                  {
                    fontSize: `${STATUS_ICON_SIZE_EM}em`,
                    "--plaza-dur": `${ANIM_STATUS_BOUNCE_MS}ms`,
                  } as CSSProperties
                }
              >
                {status.icon}
              </span>
              <span className="sr-only">{status.label}</span>
            </>
          )}
          {user.nickname}
        </span>
        {showDepartment && (
          <span className="text-[0.8em] leading-tight opacity-85">
            {department}
          </span>
        )}
      </span>
    </>
  );

  // 🍠 떠오르는 효과: 한 요소만 렌더링하고 위치만 바꿈 (카드를 열고 닫아도 다시 마운트되지 않음).
  // 카드가 열려 있으면(보내는 쪽) 카드의 🍠 버튼 위치에서 시작해 카드 위로, 아니면 이름표 위에서 시작.
  // 재생이 끝난 key는 donePlayedKey에 기록해서 다시 재생하지 않음
  const onCard = cardOpen && !isMe;
  const cheerFloat =
    floatKey != null && floatKey !== donePlayedKey ? (
          <span
            key={floatKey}
            aria-hidden
            onAnimationEnd={(e) => {
              // 자식(김·통 튀기)에서 올라온 이벤트는 무시, 🍠 자체의 마지막 애니메이션만 끝으로 침
              if (e.target !== e.currentTarget) return;
              if (
                e.animationName === "plaza-float" ||
                e.animationName === "plaza-drop-fade-out"
              )
                setDonePlayedKey(floatKey);
            }}
            className={`${isMe ? "plaza-drop" : "plaza-float"} pointer-events-none absolute leading-none`}
            style={
              {
                left: "0%",
                bottom: onCard
                  ? // 카드 아래변(이름표 위 + 이름표 높이 + 꼬리 간격) 기준 🍠 버튼 위치
                    `calc(${-top + LABEL_GAP_CQW}cqw + ${(isMe ? 5.2 : 2.4) + CARD_TAIL_HEIGHT_EM + CARD_TAIL_GAP_EM} * max(${LABEL_MIN_FONT_PX}px, ${labelFont}cqw) + ${ANIM_FLOAT_CARD_START_EM}em)`
                  : `calc(${-top + LABEL_GAP_CQW}cqw + ${isMe ? 5.2 : 2.4}em)`,
                // 카드(PROFILE_CARD_Z_INDEX)보다 위
                zIndex: PROFILE_CARD_Z_INDEX + 1,
                "--float-rise": `${onCard ? ANIM_FLOAT_CARD_RISE_EM : ANIM_FLOAT_RISE_EM}em`,
                marginLeft: "-0.5em",
                fontSize: `calc(max(${LABEL_MIN_FONT_PX}px, ${labelFont}cqw) * 1.6)`,
                "--plaza-dur": `${ANIM_CHEER_FLOAT_MS}ms`,
                "--drop-height": `${ANIM_DROP_HEIGHT_EM}em`,
                "--drop-land": `${ANIM_DROP_LAND_MS}ms`,
                "--drop-fade-in": `${ANIM_DROP_FADE_IN_MS}ms`,
                "--drop-fade-out": `${ANIM_DROP_FADE_OUT_MS}ms`,
                "--drop-fade-out-delay": `${ANIM_DROP_MS - ANIM_DROP_FADE_OUT_MS}ms`,
              } as CSSProperties
            }
          >
            {/* 안쪽: 착지 후 통 튀는 효과(내 캐릭터만). 김은 이 안에서 🍠 위에 붙음 */}
            <span
              className={`relative inline-block leading-none ${isMe ? "plaza-drop-land" : ""}`}
              style={
                {
                  "--drop-land": `${ANIM_DROP_LAND_MS}ms`,
                  "--drop-bounce": `${ANIM_DROP_BOUNCE_HEIGHT_EM}em`,
                  "--drop-bounce-dur": `${ANIM_DROP_BOUNCE_MS}ms`,
                } as CSSProperties
              }
            >
            {Array.from({ length: steam.count }, (_, i) => (
              <span
                key={i}
                aria-hidden
                className="plaza-steam"
                style={
                  {
                    left: `${steam.leftMinPercent + (i * (steam.leftMaxPercent - steam.leftMinPercent)) / (steam.count - 1)}%`,
                    "--plaza-steam-dur": `${steam.durationMs}ms`,
                    "--steam-w": `${steam.widthEm}em`,
                    "--steam-h": `${steam.heightEm}em`,
                    "--steam-rise": `${steam.riseEm}em`,
                    "--steam-peak": steam.peakOpacity,
                    "--steam-alpha": steam.alpha,
                    "--steam-bottom": `${steam.bottomPercent}%`,
                    animationDelay: `${(isMe ? ANIM_DROP_LAND_MS : 0) + steam.startDelayMs + steam.staggerMs * i}ms`,
                  } as CSSProperties
                }
              />
            ))}
            🍠
            </span>
          </span>
    ) : null;

  // 앵커(발밑/엉덩이)가 좌석 좌표에 오는 0×0 기준점. 자체 stacking context 없음 →
  // 자식들이 광장 전체에서 y 순서로 겹침(스프라이트 z, 이름표 z+1). 내 이름표만 맨 위.
  return (
    <div
      className="absolute"
      style={{ left: `${seat.x}%`, top: `${seat.y}%`, width: 0, height: 0 }}
    >
      {/* 발밑 그림자: 가운데 진하고 가장자리 흐림 */}
      <div
        aria-hidden
        className={`absolute rounded-[50%] ${hopParity ? `plaza-shadow-${hopParity}` : ""}`}
        style={{
          "--plaza-hop-dur": `${ANIM_HOP_MS}ms`,
          "--plaza-hop-delay": `${ANIM_DROP_LAND_MS}ms`,
          width: `${shadowW}cqw`,
          height: `${shadowW * SHADOW_ASPECT}cqw`,
          left: `${-shadowW / 2}cqw`,
          top: `${feetY - (shadowW * SHADOW_ASPECT) / 2}cqw`,
          background: `radial-gradient(ellipse at center, rgba(0,0,0,${shadowOpacity}) 0%, rgba(0,0,0,${shadowOpacity * 0.5}) 50%, rgba(0,0,0,0) 100%)`,
          zIndex: z - 1,
        } as CSSProperties}
      />
      {/* 내 캐릭터 발밑 링 */}
      {isMe && (
        <div
          aria-hidden
          className="absolute rounded-[50%] border-solid"
          style={{
            width: `${shadowW * 1.1}cqw`,
            height: `${shadowW * 1.1 * SHADOW_ASPECT}cqw`,
            left: `${(-shadowW * 1.1) / 2}cqw`,
            top: `${feetY - (shadowW * 1.1 * SHADOW_ASPECT) / 2}cqw`,
            borderWidth: `${MY_RING_WIDTH_CQW}cqw`,
            borderColor: UI_ACCENT,
            boxShadow: `0 0 ${MY_RING_GLOW_CQW}cqw ${UI_ACCENT}, inset 0 0 ${MY_RING_GLOW_CQW * 0.6}cqw ${UI_ACCENT}`,
            zIndex: z - 1,
          }}
        />
      )}

      {/* 스프라이트 + 이름표를 하나의 버튼으로 묶음: 호버/키보드 포커스로 학과 미리보기, 누르면 프로필 카드.
          버튼 자체는 static·0×0이라 stacking context를 만들지 않음 */}
      <button
        type="button"
        data-plaza-user={user.userId}
        aria-expanded={cardOpen}
        onPointerEnter={hoverHandlers.onPointerEnter}
        onPointerLeave={hoverHandlers.onPointerLeave}
        onClick={hoverHandlers.onClick}
        onFocus={hoverHandlers.onFocus}
        onBlur={hoverHandlers.onBlur}
        className="group block h-0 w-0 cursor-pointer appearance-none border-0 bg-transparent p-0 text-left outline-none"
      >
        <Image
          src={sprite.src}
          width={sprite.width}
          height={sprite.height}
          alt=""
          draggable={false}
          className={`absolute max-w-none select-none ${hopParity ? `plaza-hop-${hopParity}` : ""}`}
          style={{
            "--plaza-hop-dur": `${ANIM_HOP_MS}ms`,
          "--plaza-hop-delay": `${ANIM_DROP_LAND_MS}ms`,
            "--plaza-hop-height": `${h * ANIM_HOP_HEIGHT_RATIO}cqw`,
            "--plaza-hop-squash": ANIM_HOP_SQUASH,
            "--plaza-hop-stretch": ANIM_HOP_STRETCH,
            transformOrigin: "50% 100%", // 발바닥 기준으로 납작·길쭉
            width: `${w}cqw`,
            height: `${h}cqw`,
            left: `${-w / 2}cqw`,
            top: `${top}cqw`,
            filter,
            zIndex: z,
          } as CSSProperties}
        />

        {/* 머리 위: (내 표시) + 닉네임 + 학과 + 상태.
            머리-이름표 간격은 padding으로 둬서 스프라이트와 이름표 사이 틈에서도 호버가 유지됨 */}
        <span
          className="absolute flex flex-col items-center whitespace-nowrap"
          style={{
            left: 0,
            // 이름표 상자 아래변 = 원근 배율이 적용된 머리 꼭대기(앵커 위 -top)
            bottom: `${-top}cqw`,
            paddingBottom: `${LABEL_GAP_CQW}cqw`,
            transform: "translateX(-50%)",
            // 화면 기준 최소 글자 크기 보장 (상태 아이콘·학과는 em이라 같이 커짐)
            fontSize: `max(${LABEL_MIN_FONT_PX}px, ${labelFont}cqw)`,
            // 내 이름표만 맨 위, 나머지는 자기 캐릭터와 같은 순서(바로 위)
            zIndex: isMe ? 100000 : z + 1,
          }}
        >
          {labelBody}
        </span>
      </button>

      {cheerFloat}

      {/* 말풍선: 카드와 같은 방식으로 [말풍선 → 보이지 않는 이름표 복제]를 쌓아 이름표 바로 위에 붙임 */}
      {bubble && !cardOpen && (
        <div
          aria-live="polite"
          className="pointer-events-none absolute flex flex-col items-center"
          style={{
            left: 0,
            bottom: `${-top}cqw`,
            paddingBottom: `${LABEL_GAP_CQW}cqw`,
            transform: "translateX(-50%)",
            fontSize: `max(${LABEL_MIN_FONT_PX}px, ${labelFont}cqw)`,
            // 이름표(내 것 100000)보다 위, 프로필 카드보다 아래
            zIndex: PROFILE_CARD_Z_INDEX - 1,
          }}
        >
          <div
            className="w-max max-w-[10em] whitespace-pre-wrap break-words rounded-xl px-[0.7em] py-[0.35em] text-center leading-snug"
            style={{
              marginBottom: "0.4em",
              background: "rgba(255, 250, 240, 0.92)",
              color: UI_ACCENT_TEXT,
            }}
          >
            {bubble}
          </div>
          <div aria-hidden className="invisible flex flex-col items-center whitespace-nowrap">
            {labelBody}
          </div>
        </div>
      )}

      {/* 프로필 카드: 버튼 안에 버튼을 넣을 수 없어서 형제로 둠.
          이름표와 같은 위치·글자 크기의 상자 안에서 [카드 → 보이지 않는 이름표 복제] 순으로 쌓아서,
          이름표 크기가 달라도 카드가 이름표 바로 위에 일정한 간격으로 붙음 */}
      {cardOpen && (
        <div
          onClick={(e) => e.stopPropagation()}
          // 이름표 복제 영역이 아래 이름표 버튼의 클릭·호버를 가로채지 않게 통과, 카드만 받음
          className="pointer-events-none absolute flex flex-col items-center whitespace-nowrap"
          style={{
            left: 0,
            bottom: `${-top}cqw`,
            paddingBottom: `${LABEL_GAP_CQW}cqw`,
            transform: "translateX(-50%)",
            fontSize: `max(${LABEL_MIN_FONT_PX}px, ${labelFont}cqw)`,
            zIndex: PROFILE_CARD_Z_INDEX,
          }}
        >
          <div
            className="pointer-events-auto"
            style={{
              marginBottom: `${CARD_TAIL_HEIGHT_EM + CARD_TAIL_GAP_EM}em`,
            }}
          >
            <PlazaProfileCard
              user={user}
              isMe={isMe}
              cooldownSec={cooldownSec}
              justSent={justSent}
              onCheer={onCheer}
            />
          </div>
          <div
            aria-hidden
            className="invisible flex flex-col items-center"
          >
            {labelBody}
          </div>
        </div>
      )}

    </div>
  );
}
