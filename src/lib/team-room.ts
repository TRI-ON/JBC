import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import type {
  RecruitMember,
  RecruitPost,
  RecruitPostWithMeta,
  TeamMember,
  TeamMessage,
  TeamRoom,
} from "@/types/team";

type AppSupabase = SupabaseClient<Database>;

const ROOMS_TABLE = "rooms";
const ROOM_MEMBERS_TABLE = "room_members";
const MESSAGES_TABLE = "messages";

// database.ts에 recruit_*/rooms* 테이블 타입이 반영되기 전 임시 헬퍼
const table = (supabase: AppSupabase, name: string): any =>
  supabase.from(name as any);

export async function fetchRecruitPostsWithMeta(
  supabase: AppSupabase
): Promise<RecruitPostWithMeta[]> {
  const { data: posts, error: postsError } = await table(supabase, "recruit_posts")
    .select("*")
    .order("created_at", { ascending: false });

  if (postsError) throw postsError;

  const postRows = (posts ?? []) as RecruitPost[];
  if (postRows.length === 0) return [];

  const postIds = postRows.map((p) => p.id);
  const { data: members, error: membersError } = await table(
    supabase,
    "recruit_members"
  )
    .select("post_id, user_id, created_at")
    .in("post_id", postIds);

  if (membersError) throw membersError;

  const memberRows = (members ?? []) as RecruitMember[];
  const authorIds = Array.from(new Set(postRows.map((p) => p.author_id)));

  const { data: profiles, error: profilesError } = await supabase
    .from("profiles")
    .select("id, nickname, department")
    .in("id", authorIds);

  if (profilesError) throw profilesError;

  const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));

  const memberMap = new Map<string, string[]>();
  for (const m of memberRows) {
    const list = memberMap.get(m.post_id) ?? [];
    list.push(m.user_id);
    memberMap.set(m.post_id, list);
  }

  return postRows.map((post) => {
    const ids = Array.from(
      new Set([post.author_id, ...(memberMap.get(post.id) ?? [])])
    );
    const author = profileMap.get(post.author_id);
    return {
      ...post,
      author_nickname: author?.nickname ?? null,
      author_department: author?.department ?? null,
      member_ids: ids,
      member_count: ids.length,
    };
  });
}

export async function createRecruitPost(
  supabase: AppSupabase,
  input: {
    authorId: string;
    teamName: string;
    projectTitle: string;
    summary?: string | null;
    capacity: number;
  }
): Promise<RecruitPost> {
  const trimmedSummary = input.summary?.trim() ?? "";
  if (Array.from(trimmedSummary).length > 20) {
    throw new Error("한 줄 설명은 20자 이내로 입력해 주세요.");
  }

  const { data, error } = await table(supabase, "recruit_posts")
    .insert({
      author_id: input.authorId,
      team_name: input.teamName.trim(),
      project_title: input.projectTitle.trim(),
      summary: trimmedSummary || null,
      capacity: input.capacity,
      status: "open",
      room_id: null,
    })
    .select("*")
    .single();

  if (error) throw error;
  const post = data as RecruitPost;

  // 작성자를 recruit_members에도 선등록 (중복 무시)
  const { error: memberError } = await table(supabase, "recruit_members").upsert(
    { post_id: post.id, user_id: input.authorId },
    { onConflict: "post_id,user_id", ignoreDuplicates: true }
  );
  if (memberError) throw memberError;

  return post;
}

export async function joinRecruitPost(
  supabase: AppSupabase,
  postId: string,
  userId: string
): Promise<void> {
  const { error } = await table(supabase, "recruit_members").upsert(
    { post_id: postId, user_id: userId },
    { onConflict: "post_id,user_id", ignoreDuplicates: true }
  );
  if (error) throw error;
}

export async function leaveRecruitPost(
  supabase: AppSupabase,
  postId: string,
  userId: string
): Promise<void> {
  const { error } = await table(supabase, "recruit_members")
    .delete()
    .eq("post_id", postId)
    .eq("user_id", userId);
  if (error) throw error;
}

/**
 * 인원 충족 시 rooms / room_members 생성(중복 방지) 및 recruit_posts 갱신
 */
export async function confirmRecruitAndCreateRoom(
  supabase: AppSupabase,
  postId: string
): Promise<{ roomId: string; alreadyConfirmed: boolean }> {
  const { data: postData, error: postError } = await table(supabase, "recruit_posts")
    .select("*")
    .eq("id", postId)
    .single();

  if (postError) throw postError;
  const post = postData as RecruitPost;

  if (post.room_id) {
    return { roomId: post.room_id, alreadyConfirmed: true };
  }

  const { data: memberData, error: memberError } = await table(
    supabase,
    "recruit_members"
  )
    .select("user_id")
    .eq("post_id", postId);

  if (memberError) throw memberError;

  const participantIds = Array.from(
    new Set([
      post.author_id,
      ...((memberData ?? []) as { user_id: string }[]).map((m) => m.user_id),
    ])
  );

  const { data: roomData, error: roomError } = await table(supabase, ROOMS_TABLE)
    .insert({
      name: `${post.team_name} · ${post.project_title}`,
      type: "team",
      created_by: post.author_id,
    })
    .select("*")
    .single();

  if (roomError) throw roomError;
  const room = roomData as TeamRoom;

  const memberRows = participantIds.map((userId) => ({
    room_id: room.id,
    user_id: userId,
    role: userId === post.author_id ? "owner" : "member",
  }));

  const { error: tmError } = await table(supabase, ROOM_MEMBERS_TABLE).upsert(
    memberRows,
    { onConflict: "room_id,user_id", ignoreDuplicates: true }
  );
  if (tmError) throw tmError;

  const { data: updated, error: updateError } = await table(
    supabase,
    "recruit_posts"
  )
    .update({ status: "confirmed", room_id: room.id })
    .eq("id", postId)
    .is("room_id", null)
    .select("room_id")
    .maybeSingle();

  if (updateError) throw updateError;

  if (!updated) {
    const { data: latest } = await table(supabase, "recruit_posts")
      .select("room_id")
      .eq("id", postId)
      .single();
    if (latest?.room_id) {
      return { roomId: latest.room_id, alreadyConfirmed: true };
    }
  }

  return { roomId: room.id, alreadyConfirmed: false };
}

export async function checkTeamMembership(
  supabase: AppSupabase,
  roomId: string,
  userId: string
): Promise<boolean> {
  const { data, error } = await table(supabase, ROOM_MEMBERS_TABLE)
    .select("room_id")
    .eq("room_id", roomId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) return false;
  return Boolean(data);
}

export async function fetchTeamRoomDetail(
  supabase: AppSupabase,
  roomId: string
): Promise<{
  room: TeamRoom | null;
  members: TeamMember[];
  messages: TeamMessage[];
}> {
  const [
    { data: roomData, error: roomError },
    { data: memberData, error: memberError },
    { data: messageData, error: messageError },
  ] = await Promise.all([
    table(supabase, ROOMS_TABLE).select("*").eq("id", roomId).maybeSingle(),
    table(supabase, ROOM_MEMBERS_TABLE).select("*").eq("room_id", roomId),
    table(supabase, MESSAGES_TABLE)
      .select("*")
      .eq("room_id", roomId)
      .order("created_at", { ascending: false })
      .limit(200),
  ]);

  if (roomError) throw roomError;
  if (memberError) throw memberError;
  if (messageError) throw messageError;

  const members = (memberData ?? []) as TeamMember[];
  const messages = [...((messageData ?? []) as TeamMessage[])].reverse();

  const userIds = Array.from(
    new Set([
      ...members.map((m) => m.user_id),
      ...messages.map((msg) => msg.sender_id),
    ])
  );

  const profileMap = new Map<
    string,
    { nickname: string; department: string | null }
  >();

  if (userIds.length > 0) {
    const { data: profiles, error: profilesError } = await supabase
      .from("profiles")
      .select("id, nickname, department")
      .in("id", userIds);

    if (profilesError) throw profilesError;

    for (const p of profiles ?? []) {
      profileMap.set(p.id, { nickname: p.nickname, department: p.department });
    }
  }

  return {
    room: (roomData as TeamRoom | null) ?? null,
    members: members.map((m) => ({
      ...m,
      nickname: profileMap.get(m.user_id)?.nickname ?? null,
      department: profileMap.get(m.user_id)?.department ?? null,
    })),
    messages: messages.map((msg) => ({
      ...msg,
      sender_nickname: profileMap.get(msg.sender_id)?.nickname ?? null,
      sender_department: profileMap.get(msg.sender_id)?.department ?? null,
    })),
  };
}

/**
 * 모집글 삭제 (작성자 본인만 가능; RLS + authorId 이중 가드)
 */
export async function deleteRecruitPost(
  supabase: AppSupabase,
  postId: string,
  authorId: string
): Promise<void> {
  const { error: membersError } = await table(supabase, "recruit_members")
    .delete()
    .eq("post_id", postId);
  if (membersError) throw membersError;

  const { error } = await table(supabase, "recruit_posts")
    .delete()
    .eq("id", postId)
    .eq("author_id", authorId);
  if (error) throw error;
}

/**
 * 팀 탈퇴 (room_members에서 본인 행 제거)
 */
export async function leaveTeamRoom(
  supabase: AppSupabase,
  roomId: string,
  userId: string
): Promise<void> {
  const { error } = await table(supabase, ROOM_MEMBERS_TABLE)
    .delete()
    .eq("room_id", roomId)
    .eq("user_id", userId);
  if (error) throw error;
}

/**
 * 팀플 서버(방) 삭제 (생성자/방장용; FK cascade 없으면 하위 데이터 선삭제)
 */
export async function deleteTeamRoom(
  supabase: AppSupabase,
  roomId: string,
  userId: string
): Promise<void> {
  const { error: msgError } = await table(supabase, MESSAGES_TABLE)
    .delete()
    .eq("room_id", roomId);
  if (msgError) throw msgError;

  const { error: memError } = await table(supabase, ROOM_MEMBERS_TABLE)
    .delete()
    .eq("room_id", roomId);
  if (memError) throw memError;

  const { error: roomError } = await table(supabase, ROOMS_TABLE)
    .delete()
    .eq("id", roomId)
    .eq("created_by", userId);
  if (roomError) throw roomError;
}