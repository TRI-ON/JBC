import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import "@fontsource/gaegu/latin-400.css";
import "@fontsource/gaegu/latin-700.css";
import "@fontsource/gaegu/korean-400.css";
import "@fontsource/gaegu/korean-700.css";
import "@fontsource/gowun-dodum/latin-400.css";
import "@fontsource/gowun-dodum/korean-400.css";
import {
  CLASSROOM_ASPECT_RATIO,
  CLASSROOM_BACKGROUND,
  CLASSROOM_BOARD_AREA,
} from "@/constants/classroom";

interface ClassroomBoardProps {
  children: ReactNode;
  /** 뒤로가기 버튼 문구. 예: "‹ 광장으로" */
  backLabel?: string;
  /** 뒤로가기 이동 주소 (서버 컴포넌트에서도 사용 가능) */
  backHref?: string;
  /** 뒤로가기 클릭 처리 (backHref가 없을 때) */
  onBack?: () => void;
}

const BACK_BUTTON_CLASS =
  "inline-block rounded-md bg-black/35 px-4 py-2 text-sm font-medium text-[#f4f1e6] backdrop-blur-sm transition hover:bg-black/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f4f1e6] wide:text-base";

/**
 * 교실 칠판 틀.
 * - wide 이상: 교실 이미지를 화면에 꽉 채우고(cover), 칠판 영역에 children 배치
 * - wide 미만: 흐린 교실 사진 위에 칠판색 카드 + 얇고 진한 나무 테두리
 *
 * children은 한 번만 렌더링한다(실시간 구독 등이 두 번 생기지 않게).
 * 폰/큰 화면 차이는 CSS(wide:)로만 바꾼다.
 */
export default function ClassroomBoard({
  children,
  backLabel,
  backHref,
  onBack,
}: ClassroomBoardProps) {
  // 이미지와 같은 비율의 박스를 화면을 덮도록(cover) 키운 뒤, 그 안에서 % 로 칠판을 놓는다.
  // 이렇게 하면 화면 비율이 달라도 칠판이 이미지 속 위치에서 어긋나지 않는다.
  const layoutVars = {
    "--stage-w": `max(100cqw, calc(100cqh * ${CLASSROOM_ASPECT_RATIO}))`,
    "--stage-ratio": `${CLASSROOM_BACKGROUND.width} / ${CLASSROOM_BACKGROUND.height}`,
    "--board-left": `${CLASSROOM_BOARD_AREA.left}%`,
    "--board-top": `${CLASSROOM_BOARD_AREA.top}%`,
    "--board-w": `${CLASSROOM_BOARD_AREA.width}%`,
    "--board-h": `${CLASSROOM_BOARD_AREA.height}%`,
  } as CSSProperties;

  let backButton: ReactNode = null;
  if (backLabel && backHref) {
    backButton = (
      <Link href={backHref} className={BACK_BUTTON_CLASS}>
        {backLabel}
      </Link>
    );
  } else if (backLabel && onBack) {
    backButton = (
      <button type="button" onClick={onBack} className={BACK_BUTTON_CLASS}>
        {backLabel}
      </button>
    );
  }

  return (
    <div
      className="classroom-cursor chalk-font relative min-h-dvh overflow-hidden bg-[#0d1512] wide:h-dvh wide:min-h-0 wide:[container-type:size]"
      style={layoutVars}
    >
      {/* 분필선 테두리용 SVG 필터: 한 번만 정의하고 .chalk-border::before 에서만 사용 (글씨에는 쓰지 않음) */}
      <svg width="0" height="0" aria-hidden="true" focusable="false" className="absolute">
        <filter id="chalk-rough" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.2" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id="chalk-rough-faint" x="-3%" y="-10%" width="106%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="5" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="0.6" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id="chalk-rough-soft" x="-3%" y="-10%" width="106%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="9" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.1" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>

      {/* 폰: 뒤에 흐린 교실 사진 */}
      <img
        src={CLASSROOM_BACKGROUND.src}
        alt=""
        draggable={false}
        className="pointer-events-none fixed inset-0 h-full w-full scale-110 object-cover opacity-60 blur-md select-none wide:hidden"
      />

      {backButton ? (
        <div className="relative z-10 px-3 pt-3 wide:absolute wide:top-4 wide:left-4 wide:p-0">
          {backButton}
        </div>
      ) : null}

      {/* 큰 화면: 이미지 비율 박스(cover)를 화면 가운데에 */}
      <div className="relative p-3 wide:absolute wide:top-1/2 wide:left-1/2 wide:aspect-(--stage-ratio) wide:w-(--stage-w) wide:-translate-x-1/2 wide:-translate-y-1/2 wide:p-0">
        <img
          src={CLASSROOM_BACKGROUND.src}
          alt=""
          draggable={false}
          className="absolute inset-0 hidden h-full w-full object-cover select-none wide:block"
        />
        {/* 칠판: 폰은 칠판색 카드 + 얇고 진한 나무 테두리, 큰 화면은 이미지 속 칠판 영역 (넘치면 칠판 안에서만 스크롤) */}
        <div className="rounded-lg border-4 border-[#3b2414] bg-[#1f3b2f] p-4 text-sm text-[#f4f1e6] shadow-[inset_0_0_0_1px_rgba(0,0,0,0.4),0_6px_20px_rgba(0,0,0,0.55)] wide:absolute wide:top-(--board-top) wide:left-(--board-left) wide:h-(--board-h) wide:w-(--board-w) wide:overflow-y-auto wide:overscroll-contain wide:rounded-none wide:border-0 wide:bg-transparent wide:p-[1.5%] wide:text-base wide:shadow-none chalk-scroll 2xl:text-lg">
          {children}
        </div>
      </div>
    </div>
  );
}