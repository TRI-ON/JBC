"use client";

import type { CSSProperties } from "react";
import { ANIM_TOAST_IN_MS, ANIM_TOAST_OUT_MS } from "@/constants/plaza";
import { formatCheerParts } from "@/lib/plaza/formatCheer";
import type { PlazaCheer } from "@/types/plaza";

interface Props {
  /** 지금 한 토스트로 묶여 표시 중인 응원 (오래된 순). 비어 있으면 토스트 없음 */
  group: PlazaCheer[];
  /** 토스트 한 개당 하나의 키 (새 토스트일 때만 나타나는 애니메이션 재생) */
  groupKey: number;
  /** 사라지는 중 */
  leaving: boolean;
}

export default function PlazaCheerToast({ group, groupKey, leaving }: Props) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none absolute inset-x-0 top-0 z-[10001] flex justify-center px-4 pt-[max(1.75rem,calc(env(safe-area-inset-top)+0.75rem))]"
    >
      {group.length > 0 && (
        <div
          key={groupKey}
          style={
            {
              "--plaza-in": `${ANIM_TOAST_IN_MS}ms`,
              "--plaza-out": `${ANIM_TOAST_OUT_MS}ms`,
            } as CSSProperties
          }
          className={`${leaving ? "plaza-toast-leaving" : "plaza-toast"} max-w-full rounded-full bg-[rgba(35,27,22,0.88)] px-[1.125rem] py-[0.55rem] text-center text-base break-keep max-[389px]:text-[15px] font-medium text-white shadow-lg backdrop-blur`}
        >
          {/* 덩어리 사이에서만 줄바꿈 (inline-block). 덩어리가 너무 길면 안에서는 단어 단위(break-keep) */}
          {formatCheerParts(group).map((part, i) => (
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
