import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ClassroomBoard from "@/components/classroom/ClassroomBoard";
import RecruitBoard from "@/components/team/RecruitBoard";

async function RecruitContent() {
  await connection();
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  return <RecruitBoard currentUserId={user.id} />;
}

export default function RecruitPage() {
  return (
    <ClassroomBoard backLabel="‹ 광장으로" backHref="/">
      <Suspense
        fallback={
          <p className="text-sm text-[#f4f1e6]/65 lg:text-base">
            모집판을 불러오는 중...
          </p>
        }
      >
        <RecruitContent />
      </Suspense>
    </ClassroomBoard>
  );
}
