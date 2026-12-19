// 칠판 장식용 분필 그림 (SVG, 화면 전용). 선은 둥근 끝으로 손으로 그은 느낌.

/** 분필선 사람 3명 묶음 아이콘 (제목 왼쪽): 가운데 1명 앞, 양옆 2명 살짝 뒤. 선은 제목 획 굵기, 손으로 그린 듯 살짝 삐뚤게 */
export function ChalkPersonIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 76 46"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="3.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {/* 왼쪽 뒤 사람 */}
      <path d="M8.5 17.6c0-2.9 2.3-5.3 5.2-5.4 2.9-.1 5.3 2.2 5.4 5.1.1 2.9-2.2 5.4-5.1 5.5-2.8.1-5.5-2-5.5-5.2z" />
      <path d="M3.2 42.5c.5-7.6 4-12.6 9.8-13 3.1-.2 5.6.8 7.8 2.6" />
      {/* 오른쪽 뒤 사람 */}
      <path d="M56.9 17.2c.1-2.9 2.5-5.2 5.4-5.1 2.9.1 5.3 2.5 5.1 5.4-.2 2.9-2.6 5.2-5.5 5.1-2.9-.1-5.1-2.4-5-5.4z" />
      <path d="M72.9 42.3c-.6-7.5-4.2-12.4-10-12.8-3-.2-5.5.9-7.6 2.7" />
      {/* 가운데 앞 사람 */}
      <path d="M29.5 12.6c.2-4.7 4-8.4 8.6-8.2 4.6.2 8.2 4.1 8 8.8-.2 4.6-4.1 8.2-8.7 8-4.5-.3-8.1-4.1-7.9-8.6z" />
      <path d="M21.4 43.1c.8-9.6 6-15.6 16.4-15.4 10 .2 15.1 6.2 16.2 15.4" />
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
