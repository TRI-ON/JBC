"use client";

import { useState } from "react";
import PlazaScene from "@/components/plaza/PlazaScene";
import type { PlazaStatus, PlazaUser } from "@/types/plaza";

const MY_USER_ID = "mock-me";

// TODO: 실시간 담당이 Presence 데이터로 교체 (PlazaScene은 props만 받음)
// 가짜 시각은 고정값 사용 (Date.now()는 prerender 시 빌드 에러)
const MOCK_NOW = 1_700_000_000_000;

function createMockUsers(): PlazaUser[] {
  const now = MOCK_NOW;
  const base = { joinedAt: now, seatedAt: now };
  return [
    // 모닥불 벤치 그룹
    { ...base, userId: "mock-1", nickname: "모닥이", department: "컴퓨터공학과", seatId: "bench-1", status: "status1", tabId: "tab-1" },
    { ...base, userId: "mock-2", nickname: "별빛", department: "디자인학과", seatId: "bench-4", status: "status2", tabId: "tab-2" },
    { ...base, userId: "mock-3", nickname: "코딩왕", department: "소프트웨어학과", seatId: "bench-7", status: "status3", tabId: "tab-3" },
    // 운동장: 농구장 근처
    { ...base, userId: "mock-4", nickname: "하늘", department: "경영학과", seatId: "spawn-26", status: "status2", tabId: "tab-4" },
    { ...base, userId: "mock-6", nickname: "달빛", department: "음악학과", seatId: "spawn-25", status: "status3", tabId: "tab-6" },
    // 운동장: 푸드트럭 근처 (나 포함)
    { ...base, userId: MY_USER_ID, nickname: "나", department: "정보보호학과", seatId: "spawn-14", status: "status1", tabId: "tab-me" },
    { ...base, userId: "mock-5", nickname: "밤톨", department: "건축학과", seatId: "spawn-13", status: "status1", tabId: "tab-5" },
  ];
}

export default function HomePage() {
  const [users, setUsers] = useState<PlazaUser[]>(createMockUsers);

  const handleStatusChange = (status: PlazaStatus) => {
    setUsers((prev) =>
      prev.map((u) => (u.userId === MY_USER_ID ? { ...u, status } : u)),
    );
  };

  return (
    <PlazaScene
      users={users}
      myUserId={MY_USER_ID}
      onStatusChange={handleStatusChange}
    />
  );
}
