"use client";

// 임시 확인용 페이지. 칠판 틀 확인이 끝나면 삭제할 것.
import { useRouter } from "next/navigation";
import ClassroomBoard from "@/components/classroom/ClassroomBoard";

const FAKE_POSTS = [
  {
    id: 1,
    title: "캡스톤 프로젝트 같이 하실 분",
    meta: "컴퓨터공학 · 모집 2명",
    body: "웹 서비스 만들 예정입니다. 프론트/백 상관없이 환영해요!",
  },
  {
    id: 2,
    title: "토익 스터디원 모집",
    meta: "영어영문 · 모집 4명",
    body: "주 2회 도서관에서 만나요. 목표 점수 800 이상.",
  },
  {
    id: 3,
    title: "교내 해커톤 팀 구해요",
    meta: "정보보호 · 모집 1명",
    body: "디자이너 한 분 구합니다. 경험 없어도 괜찮아요.",
  },
];

export default function ClassroomPreviewPage() {
  const router = useRouter();

  return (
    <ClassroomBoard backLabel="‹ 광장으로" onBack={() => router.push("/")}>
      <h1 className="mb-3 text-xl font-bold">팀원 모집</h1>
      <ul className="space-y-3">
        {FAKE_POSTS.map((post) => (
          <li
            key={post.id}
            className="rounded-lg border border-[#f4f1e6]/30 p-3"
          >
            <p className="font-semibold">{post.title}</p>
            <p className="text-xs text-[#f4f1e6]/70">{post.meta}</p>
            <p className="mt-1 text-sm">{post.body}</p>
          </li>
        ))}
      </ul>
    </ClassroomBoard>
  );
}
