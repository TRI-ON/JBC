"use client";

import { useEffect, useState } from "react";
import PlazaScene from "@/components/plaza/PlazaScene";
import type { PlazaCheer, PlazaStatus, PlazaUser } from "@/types/plaza";

const MY_USER_ID = "mock-me";

// 가짜 시각은 고정값 사용 (Date.now()는 prerender 시 빌드 에러)
const MOCK_NOW = 1_700_000_000_000;

// TODO: 실시간 담당이 Presence 데이터로 교체 (PlazaScene은 props만 받음)
function createMockUsers(): PlazaUser[] {
  const now = MOCK_NOW;
  const base = { joinedAt: now, seatedAt: now };
  return [
    // 모닥불 벤치 그룹
    { ...base, userId: "mock-1", nickname: "모닥이", department: "컴퓨터공학과", seatId: "bench-1", status: "study", tabId: "tab-1" },
    { ...base, userId: "mock-2", nickname: "별빛", department: "디자인학과", seatId: "bench-4", status: "assignment", tabId: "tab-2" },
    { ...base, userId: "mock-3", nickname: "코딩왕", department: null, seatId: "bench-7", status: "rest", tabId: "tab-3" },
    // 운동장: 농구장 근처
    { ...base, userId: "mock-4", nickname: "하늘", department: "경영학과", seatId: "spawn-26", status: "study", tabId: "tab-4" },
    { ...base, userId: "mock-6", nickname: "달빛", department: "음악학과", seatId: "spawn-7", status: null, tabId: "tab-6" },
    // 운동장: 푸드트럭 근처 (나 포함)
    { ...base, userId: MY_USER_ID, nickname: "나", department: "정보보호학과", seatId: "spawn-14", status: "assignment", tabId: "tab-me" },
    { ...base, userId: "mock-5", nickname: "밤톨", department: "건축학과", seatId: "spawn-13", status: "study", tabId: "tab-5" },
  ];
}

// TODO: 실시간 담당이 Broadcast cheer 수신(targetUserId === 내 id만)으로 교체
const MOCK_CHEERS: Array<{ delayMs: number; cheer: PlazaCheer }> = [
  // 1명씩 (학과 있음 / 없음)
  { delayMs: 3000, cheer: { id: "mock-cheer-1", targetUserId: MY_USER_ID, senderNickname: "모닥이", senderDepartment: "컴퓨터공학과" } },
  { delayMs: 8000, cheer: { id: "mock-cheer-2", targetUserId: MY_USER_ID, senderNickname: "코딩왕", senderDepartment: null } },
  // 한 번에 3개 → 한 토스트로 합쳐짐
  { delayMs: 12000, cheer: { id: "mock-cheer-3", targetUserId: MY_USER_ID, senderNickname: "별빛", senderDepartment: "디자인학과" } },
  { delayMs: 12000, cheer: { id: "mock-cheer-4", targetUserId: MY_USER_ID, senderNickname: "하늘", senderDepartment: "경영학과" } },
  { delayMs: 12000, cheer: { id: "mock-cheer-5", targetUserId: MY_USER_ID, senderNickname: "달빛", senderDepartment: "음악학과" } },
  // 토스트가 떠 있는 동안 2개 더 (같은 토스트에 합쳐지고 시간 연장, 최대 7초)
  { delayMs: 14000, cheer: { id: "mock-cheer-6", targetUserId: MY_USER_ID, senderNickname: "밤톨", senderDepartment: "건축학과" } },
  { delayMs: 16000, cheer: { id: "mock-cheer-7", targetUserId: MY_USER_ID, senderNickname: "모닥이", senderDepartment: "컴퓨터공학과" } },
];

export default function HomePage() {
  const [users, setUsers] = useState<PlazaUser[]>(createMockUsers);

  const [cheers, setCheers] = useState<PlazaCheer[]>([]);

  // 접속 몇 초 뒤 가짜 응원이 들어옴 (확인용)
  useEffect(() => {
    const timers = MOCK_CHEERS.map(({ delayMs, cheer }) =>
      setTimeout(() => setCheers((prev) => [...prev, cheer]), delayMs),
    );
    return () => timers.forEach(clearTimeout);
  }, []);

  const handleCheerShown = (cheerId: string) => {
    setCheers((prev) => prev.filter((c) => c.id !== cheerId));
  };

  // TODO: 실시간 담당이 Broadcast cheer 전송으로 교체
  const handleCheer = () => {
  };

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
      onCheer={handleCheer}
      cheers={cheers}
      onCheerShown={handleCheerShown}
    />
  );
}
