import Image from "next/image";
import { getCharacterSprite } from "@/constants/characters";
import {
  CHARACTER_WIDTH_PERCENT,
  PERSPECTIVE_SCALE_MAX,
  PERSPECTIVE_SCALE_MIN,
  PLAZA_STATUS_MAP,
} from "@/constants/plaza";
import type { Seat } from "@/constants/seats";
import type { PlazaUser } from "@/types/plaza";

interface Props {
  user: PlazaUser;
  seat: Seat;
  isMe: boolean;
}

export default function PlazaCharacter({ user, seat, isMe }: Props) {
  const sprite = getCharacterSprite(seat);
  const scale =
    PERSPECTIVE_SCALE_MIN +
    (seat.y / 100) * (PERSPECTIVE_SCALE_MAX - PERSPECTIVE_SCALE_MIN);
  const status = PLAZA_STATUS_MAP[user.status];

  return (
    <div
      className="absolute"
      style={{
        left: `${seat.x}%`,
        top: `${seat.y}%`,
        width: `${CHARACTER_WIDTH_PERCENT}%`,
        // 발밑(하단 중앙)이 좌표에 오도록
        transform: `translate(-50%, -100%) scale(${scale})`,
        transformOrigin: "50% 100%",
        zIndex: Math.round(seat.y * 10) + (isMe ? 1 : 0),
      }}
    >
      {/* 발밑 그림자 */}
      <div
        aria-hidden
        className="absolute left-1/2 bottom-0 h-[10%] w-[85%] -translate-x-1/2 translate-y-1/2 rounded-[50%] bg-black/25 blur-[2px]"
      />
      {/* 내 캐릭터 발밑 링 */}
      {isMe && (
        <div
          aria-hidden
          className="absolute left-1/2 bottom-0 h-[13%] w-[100%] -translate-x-1/2 translate-y-1/2 rounded-[50%] border-2 border-yellow-300"
        />
      )}

      <Image
        src={sprite.src}
        width={sprite.width}
        height={sprite.height}
        alt={user.nickname}
        draggable={false}
        className="relative block h-auto w-full select-none"
      />

      {/* 머리 위: 닉네임 + 학과 + 상태 */}
      <div
        className="absolute bottom-full left-1/2 flex -translate-x-1/2 flex-col items-center whitespace-nowrap pb-[4%]"
        style={{ fontSize: "0.9cqw" }}
      >
        {isMe && (
          <span className="leading-none text-yellow-300 animate-bounce">▼</span>
        )}
        <div
          className={`flex flex-col items-center rounded-md px-[0.6em] py-[0.25em] text-white ${
            isMe ? "bg-yellow-600/80" : "bg-black/55"
          }`}
        >
          <span className="flex items-center gap-[0.3em] font-semibold leading-tight">
            <span aria-label={status.label}>{status.icon}</span>
            {user.nickname}
          </span>
          <span className="text-[0.75em] leading-tight opacity-80">
            {user.department}
          </span>
        </div>
      </div>
    </div>
  );
}
