import type { CSSProperties, ReactNode } from "react";
import {
  CLASSROOM_ASPECT_RATIO,
  CLASSROOM_BACKGROUND,
  CLASSROOM_BOARD_AREA,
} from "@/constants/classroom";

interface ClassroomBoardProps {
  children: ReactNode;
  /** 뒤로가기 버튼 문구. 예: "‹ 광장으로" */
  backLabel?: string;
  onBack?: () => void;
}

/**
 * 교실 칠판 틀.
 * - lg 이상: 교실 이미지를 화면에 꽉 채우고(cover), 칠판 영역에 children 배치
 * - lg 미만: 배경 없이 칠판색 카드 + 나무 테두리
 */
export default function ClassroomBoard({
  children,
  backLabel,
  onBack,
}: ClassroomBoardProps) {
  const showBack = Boolean(backLabel && onBack);

  // 이미지와 같은 비율의 박스를 화면을 덮도록(cover) 키운 뒤, 그 안에서 % 로 칠판을 놓는다.
  // 이렇게 하면 화면 비율이 달라도 칠판이 이미지 속 위치에서 어긋나지 않는다.
  const stageStyle: CSSProperties = {
    width: `max(100cqw, calc(100cqh * ${CLASSROOM_ASPECT_RATIO}))`,
    aspectRatio: `${CLASSROOM_BACKGROUND.width} / ${CLASSROOM_BACKGROUND.height}`,
  };
  const boardStyle: CSSProperties = {
    left: `${CLASSROOM_BOARD_AREA.left}%`,
    top: `${CLASSROOM_BOARD_AREA.top}%`,
    width: `${CLASSROOM_BOARD_AREA.width}%`,
    height: `${CLASSROOM_BOARD_AREA.height}%`,
  };

  const backButton = showBack ? (
    <button
      type="button"
      onClick={onBack}
      className="rounded-md bg-black/35 px-3 py-1.5 text-sm font-medium text-[#f4f1e6] backdrop-blur-sm transition hover:bg-black/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f4f1e6]"
    >
      {backLabel}
    </button>
  ) : null;

  return (
    <>
      {/* 큰 화면: 교실 배경 + 칠판 영역 */}
      <div className="@container relative hidden h-dvh w-full overflow-hidden bg-[#0d1512] lg:block [container-type:size]">
        <div
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
          style={stageStyle}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={CLASSROOM_BACKGROUND.src}
            alt=""
            draggable={false}
            className="absolute inset-0 h-full w-full select-none"
          />
          <div
            className="absolute overflow-y-auto overscroll-contain p-[2%] text-[#f4f1e6] [scrollbar-color:rgba(244,241,230,0.4)_transparent]"
            style={boardStyle}
          >
            {children}
          </div>
        </div>
        {backButton ? (
          <div className="absolute top-4 left-4 z-10">{backButton}</div>
        ) : null}
      </div>

      {/* 폰: 배경 없이 칠판 카드 */}
      <div className="min-h-dvh bg-[#14231c] p-3 lg:hidden">
        {backButton ? <div className="mb-3">{backButton}</div> : null}
        <div className="rounded-xl border-[10px] border-[#8a5a33] bg-[#1f3b2f] p-4 text-[#f4f1e6] shadow-[inset_0_0_0_2px_rgba(0,0,0,0.35),0_4px_14px_rgba(0,0,0,0.5)]">
          {children}
        </div>
      </div>
    </>
  );
}
