// 칠판 장식용 분필 그림 (SVG, 화면 전용). 선은 둥근 끝으로 손으로 그은 느낌.

/** 분필선 사람 아이콘 (제목 왼쪽) */
export function ChalkPersonIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="20" cy="12" r="6.5" />
      <path d="M7 35c.8-7.5 6-12 13-12s12.2 4.5 13 12" />
    </svg>
  );
}

/** 손으로 그은 듯한 금색 곡선 밑줄 (제목 아래) */
export function ChalkUnderline({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 220 14"
      preserveAspectRatio="none"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M3 9C28 3 52 11 84 6s58 5 92 1c16-2 31 1 41 3" />
      <path d="M30 12c26-3 52-1 80-2" strokeWidth="1.6" opacity="0.6" />
    </svg>
  );
}

/** 짧은 반짝이 선 몇 개 (부제목 옆) */
export function ChalkSparkle({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 28"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M10 3v8M6 7h8" />
      <path d="M26 12v6M23 15h6" />
      <path d="M14 20l1 4M12 22h4" strokeWidth="1.6" />
    </svg>
  );
}
