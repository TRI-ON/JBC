import type { Metadata } from "next";
import "./globals.css";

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
      <body>{children}</body>
    </html>
  );
}