import type { ReactNode } from "react";
import {
  CORNER_BUTTON,
  CORNER_GOLD,
  CORNER_INFO,
  CORNER_LEFT,
  CORNER_RIGHT,
  CORNER_TOP,
} from "@/constants/ui";

interface PlazaTopBarProps {
  connection: "connecting" | "reconnecting" | "connected" | string;
  count: number;
  capacity: number;
  onRecruit: () => void;
  /** 오른쪽 위 자리 (나가기 버튼). 안내창이 떠 있으면 비움 */
  right?: ReactNode;
}

/** 광장 위쪽 모서리 버튼들: 왼쪽 접속자 수 + 팀원 모집, 오른쪽 나가기 (화면 표시만) */
export default function PlazaTopBar({
  connection,
  count,
  capacity,
  onRecruit,
  right,
}: PlazaTopBarProps) {
  const connected = connection !== "connecting" && connection !== "reconnecting";
  return (
    <>
      <div
        className={`absolute ${CORNER_LEFT} ${CORNER_TOP} z-[10000] flex items-center gap-2`}
      >
        <div
          className={`pointer-events-none ${CORNER_INFO}`}
          aria-live="polite"
        >
          {connected ? (
            <>
              <span
                aria-hidden
                className="h-2 w-2 shrink-0 rounded-full bg-[#5fd98a]"
              />
              <span>
                {count} / {capacity}
                <span className="max-[359px]:hidden">명 접속 중</span>
              </span>
            </>
          ) : (
            <span>{connection === "connecting" ? "접속 중…" : "다시 연결 중…"}</span>
          )}
        </div>

        <button
          type="button"
          onClick={onRecruit}
          className={`${CORNER_BUTTON} border border-transparent hover:border-[#f3d79a]/40 hover:shadow-[0_0_12px_rgba(243,215,154,0.25)]`}
        >
          <RecruitLabel />
        </button>
      </div>

      {right ? (
        <div className={`absolute ${CORNER_RIGHT} ${CORNER_TOP} z-[10000]`}>
          {right}
        </div>
      ) : null}
    </>
  );
}

/** "팀원 모집 ›" 글씨 묶음 (금색 사람 아이콘 + 글씨 + ›). 왼쪽 위 버튼과 광장 핀 안내가 같이 씀 */
export function RecruitLabel() {
  return (
    <>
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="h-[18px] w-[18px] lg:h-5 lg:w-5"
        fill="none"
        stroke={CORNER_GOLD}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="9" cy="8" r="3.5" />
        <path d="M2.5 20c.6-3.8 3.2-6 6.5-6s5.9 2.2 6.5 6" />
        <path d="M17 5.5a3.2 3.2 0 0 1 0 6M18.5 14.4c1.8.6 3 2.4 3.3 5.1" />
      </svg>
      <span>팀원 모집</span>
      <span aria-hidden className="-ml-0.5 text-[17px] opacity-80">
        ›
      </span>
    </>
  );
}
