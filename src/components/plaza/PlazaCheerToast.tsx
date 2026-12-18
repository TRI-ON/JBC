"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import {
  ANIM_TOAST_IN_MS,
  ANIM_TOAST_OUT_MS,
  CHEER_TOAST_DURATION_MS,
} from "@/constants/plaza";
import { formatCheerParts } from "@/lib/plaza/formatCheer";
import type { PlazaCheer } from "@/types/plaza";

interface Props {
  /** 나에게 온 응원 목록. 맨 앞 하나씩 차례로 표시 */
  cheers: PlazaCheer[];
  /** 표시가 끝나면 호출 (부모가 목록에서 제거) */
  onShown: (cheerId: string) => void;
}

export default function PlazaCheerToast({ cheers, onShown }: Props) {
  const current = cheers[0];
  const currentId = current?.id;

  // 콜백 identity가 바뀌어도 타이머가 리셋되지 않게 ref로 보관
  const onShownRef = useRef(onShown);
  useEffect(() => {
    onShownRef.current = onShown;
  }, [onShown]);

  useEffect(() => {
    if (!currentId) return;
    const timer = setTimeout(
      () => onShownRef.current(currentId),
      CHEER_TOAST_DURATION_MS,
    );
    return () => clearTimeout(timer);
  }, [currentId]);

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none absolute inset-x-0 top-0 z-[10001] flex justify-center px-4 pt-[max(1.75rem,calc(env(safe-area-inset-top)+0.75rem))]"
    >
      {current && (
        <div
          key={current.id}
          style={
            {
              "--plaza-in": `${ANIM_TOAST_IN_MS}ms`,
              "--plaza-out": `${ANIM_TOAST_OUT_MS}ms`,
              // 표시 시간이 끝나는 시점에 맞춰 사라짐이 끝나도록
              "--plaza-out-delay": `${CHEER_TOAST_DURATION_MS - ANIM_TOAST_OUT_MS}ms`,
            } as CSSProperties
          }
          className="plaza-toast max-w-full rounded-full bg-[rgba(35,27,22,0.88)] px-[1.125rem] py-[0.55rem] text-center text-base break-keep max-[389px]:text-[15px] font-medium text-white shadow-lg backdrop-blur"
        >
          {/* 덩어리 사이에서만 줄바꿈 (inline-block). 덩어리가 너무 길면 안에서는 단어 단위(break-keep) */}
          {formatCheerParts(current).map((part, i) => (
            <span key={i}>
              {i > 0 && " "}
              <span className="inline-block">{part}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
