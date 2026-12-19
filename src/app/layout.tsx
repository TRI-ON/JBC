import type { Metadata } from "next";
import { Gaegu } from "next/font/google";
import "./globals.css";

// 칠판 화면의 큰 제목·팀 이름에만 쓰는 손글씨체 (CHALK_TITLE_FONT 상수로 사용)
const gaegu = Gaegu({
  weight: "700",
  subsets: ["latin"],
  preload: false, // 한글 조각은 사용할 때 자동으로 내려받음
  variable: "--font-gaegu",
  display: "swap",
});

export const metadata: Metadata = {
  title: "JBU Campfire",
  description: "중부대학교 학생들을 위한 2D 캠퍼스 모닥불 커뮤니티",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko">
      <body className={gaegu.variable}>{children}</body>
    </html>
  );
}
