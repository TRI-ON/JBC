import { Suspense } from "react";
import { connection } from "next/server";
import ClassroomBoard from "@/components/classroom/ClassroomBoard";
import {
  CHALK_BADGE,
  CHALK_CARD,
  CHALK_TEXT_DIM,
} from "@/constants/classroom";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { checkTeamMembership, fetchTeamRoomDetail } from "@/lib/team-room";
import TeamChatPanel from "@/components/team/TeamChatPanel";

/** 화면에 보여줄 역할 이름 (DB에는 owner로 저장되고 타입에는 leader로 적혀 있어 둘 다 처리) */
const ROLE_LABEL: Record<string, string> = {
  owner: "팀장",
  leader: "팀장",
  member: "팀원",
};

interface TeamRoomPageProps {
  params: Promise<{ roomId: string }>;
}

async function TeamRoomContent({ params }: TeamRoomPageProps) {
  await connection();
  const { roomId } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const isMember = await checkTeamMembership(supabase, roomId, user.id);
  if (!isMember) {
    redirect("/");
  }

  const [{ room, members, messages }, { data: myProfile }] = await Promise.all([
    fetchTeamRoomDetail(supabase, roomId),
    supabase
      .from("profiles")
      .select("nickname, department")
      .eq("id", user.id)
      .maybeSingle(),
  ]);

  if (!room) {
    redirect("/");
  }

  const roomTitle =
    "name" in room && typeof room.name === "string" ? room.name : room.title;

  return (
    <ClassroomBoard backLabel="‹ 모집판으로" backHref="/recruit">
      <div className="grid gap-4 wide:h-full wide:min-h-0 wide:grid-cols-[minmax(14rem,32%)_1fr] lg:gap-6">
        <aside
          className={`${CHALK_CARD} flex min-h-0 flex-col overflow-hidden wide:h-full`}
        >
          <div className="min-h-0 flex-1 p-4 chalk-scroll wide:overflow-y-auto wide:overscroll-contain">
            <p className="text-xs font-semibold text-(--login-gold) lg:text-sm">
              팀플 방
            </p>
            <h1 className="chalk-hand chalk-title chalk-texture mt-0.5 text-xl font-bold break-words lg:text-2xl 2xl:text-3xl">
              {roomTitle}
            </h1>

            <h2 className="mt-4 border-t border-dashed border-[#f4f1e6]/30 pt-3 text-sm font-bold lg:text-base">
              팀원 ({members.length})
            </h2>
            <ul className="mt-3 space-y-2.5">
              {members.map((m) => (
                <li
                  key={m.user_id}
                  className="flex items-start justify-between gap-2 text-sm lg:text-base"
                >
                  <div className="min-w-0 flex-1">
                    <p className="break-words font-medium">{m.nickname ?? "익명"}</p>
                    {m.department && (
                      <p
                        className={`chalk-info leading-snug text-xs [overflow-wrap:anywhere] lg:text-sm ${CHALK_TEXT_DIM}`}
                      >
                        {m.department}
                      </p>
                    )}
                  </div>
                  <span className={`${CHALK_BADGE} shrink-0`}>
                    {ROLE_LABEL[m.role as string] ?? m.role}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </aside>

        <div className="min-h-0 wide:h-full">
          <TeamChatPanel
            roomId={roomId}
            currentUserId={user.id}
            currentNickname={myProfile?.nickname ?? "익명"}
            currentDepartment={myProfile?.department ?? null}
            initialMessages={messages}
          />
        </div>
      </div>
    </ClassroomBoard>
  );
}

export default function TeamRoomPage({ params }: TeamRoomPageProps) {
  return (
    <Suspense
      fallback={
        <ClassroomBoard backLabel="‹ 모집판으로" backHref="/recruit">
          <p className={`text-sm lg:text-base ${CHALK_TEXT_DIM}`}>
            팀플 방을 불러오는 중...
          </p>
        </ClassroomBoard>
      }
    >
      <TeamRoomContent params={params} />
    </Suspense>
  );
}
