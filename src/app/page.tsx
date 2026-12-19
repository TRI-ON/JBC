"use client";

import { useEffect, useState } from "react";
import PlazaScene from "@/components/plaza/PlazaScene";
import RecruitBoard from "@/components/team/RecruitBoard";
import { createClient } from "@/lib/supabase/client";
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
  { delayMs: 3000, cheer: { id: "mock-cheer-1", targetUserId: MY_USER_ID, senderNickname: "모닥이", senderDepartment: "컴퓨터공학과" } },
  { delayMs: 8000, cheer: { id: "mock-cheer-2", targetUserId: MY_USER_ID, senderNickname: "코딩왕", senderDepartment: null } },
  { delayMs: 12000, cheer: { id: "mock-cheer-3", targetUserId: MY_USER_ID, senderNickname: "별빛", senderDepartment: "디자인학과" } },
  { delayMs: 12000, cheer: { id: "mock-cheer-4", targetUserId: MY_USER_ID, senderNickname: "하늘", senderDepartment: "경영학과" } },
  { delayMs: 12000, cheer: { id: "mock-cheer-5", targetUserId: MY_USER_ID, senderNickname: "달빛", senderDepartment: "음악학과" } },
  { delayMs: 14000, cheer: { id: "mock-cheer-6", targetUserId: MY_USER_ID, senderNickname: "밤톨", senderDepartment: "건축학과" } },
  { delayMs: 16000, cheer: { id: "mock-cheer-7", targetUserId: MY_USER_ID, senderNickname: "모닥이", senderDepartment: "컴퓨터공학과" } },
];

export default function HomePage() {
  const [users, setUsers] = useState<PlazaUser[]>(createMockUsers);
  const [cheers, setCheers] = useState<PlazaCheer[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [boardOpen, setBoardOpen] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    let active = true;

    supabase.auth.getUser().then(({ data }) => {
      if (!active) return;
      setCurrentUserId(data.user?.id ?? null);
    });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const timers = MOCK_CHEERS.map(({ delayMs, cheer }) =>
      setTimeout(() => setCheers((prev) => [...prev, cheer]), delayMs),
    );
    return () => timers.forEach(clearTimeout);
  }, []);

  useEffect(() => {
    if (!boardOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setBoardOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [boardOpen]);

  const handleCheerShown = (cheerId: string) => {
    setCheers((prev) => prev.filter((c) => c.id !== cheerId));
  };

  // TODO: 실시간 담당이 Broadcast cheer 전송으로 교체
  const handleCheer = () => {};

  const handleStatusChange = (status: PlazaStatus) => {
    setUsers((prev) =>
      prev.map((u) => (u.userId === MY_USER_ID ? { ...u, status } : u)),
    );
  };

  const boardUserId = currentUserId ?? MY_USER_ID;

  return (
    <div className="relative min-h-screen bg-neutral-50">
      {/* 광장 좌측 상단 진입 버튼 */}
      <div className="fixed left-4 top-4 z-40 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setBoardOpen((v) => !v)}
          className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white shadow-md transition hover:bg-amber-700"
        >
          {boardOpen ? "모집판 닫기" : "팀원 모집"}
        </button>
        {!currentUserId && (
          <span className="rounded-lg bg-neutral-900/75 px-2.5 py-1 text-[11px] text-neutral-100 backdrop-blur-sm">
            미로그인 미리보기
          </span>
        )}
      </div>

      <PlazaScene
        users={users}
        myUserId={MY_USER_ID}
        onStatusChange={handleStatusChange}
        onCheer={handleCheer}
        cheers={cheers}
        onCheerShown={handleCheerShown}
      />

      {/* 모집판 드로어/모달 */}
      {boardOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
          onClick={() => setBoardOpen(false)}
        >
          <div
            className="max-h-[85vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-neutral-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-neutral-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-neutral-900">팀원 모집</h2>
                <p className="text-xs text-neutral-500">
                  {currentUserId
                    ? "공지 등록 및 참가 신청이 가능합니다."
                    : "로그인 세션이 없어 임시 ID(mock-me)로 표시 중입니다."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBoardOpen(false)}
                className="rounded-lg px-2.5 py-1 text-xs font-medium text-neutral-600 hover:bg-neutral-100"
              >
                닫기 (ESC)
              </button>
            </div>

            <RecruitBoard currentUserId={boardUserId} />
          </div>
        </div>
      )}
    </div>
  );
}