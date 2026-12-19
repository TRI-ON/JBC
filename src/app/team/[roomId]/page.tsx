import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { checkTeamMembership, fetchTeamRoomDetail } from "@/lib/team-room";
import TeamChatPanel from "@/components/team/TeamChatPanel";

interface TeamRoomPageProps {
  params: Promise<{ roomId: string }>;
}

export default async function TeamRoomPage({ params }: TeamRoomPageProps) {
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

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-6 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-4">
        <div>
          <p className="text-xs font-semibold text-amber-600">팀플 서버</p>
          <h1 className="text-2xl font-bold text-neutral-900">{room.title}</h1>
        </div>
        <Link
          href="/"
          className="rounded-lg border border-neutral-300 px-3.5 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
        >
          광장으로 돌아가기
        </Link>
      </div>

      <div className="grid gap-6 md:grid-cols-[240px_1fr]">
        <aside className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
          <h2 className="text-sm font-bold text-neutral-900">
            팀원 ({members.length})
          </h2>
          <ul className="mt-3 space-y-2">
            {members.map((m) => (
              <li
                key={m.user_id}
                className="flex items-center justify-between text-xs"
              >
                <div>
                  <p className="font-medium text-neutral-800">
                    {m.nickname ?? "익명"}
                  </p>
                  {m.department && (
                    <p className="text-[11px] text-neutral-500">
                      {m.department}
                    </p>
                  )}
                </div>
                <span className="rounded bg-neutral-100 px-1.5 py-0.5 text-[10px] text-neutral-600">
                  {m.role}
                </span>
              </li>
            ))}
          </ul>
        </aside>

        <TeamChatPanel
          roomId={roomId}
          currentUserId={user.id}
          currentNickname={myProfile?.nickname ?? "익명"}
          currentDepartment={myProfile?.department ?? null}
          initialMessages={messages}
        />
      </div>
    </main>
  );
}