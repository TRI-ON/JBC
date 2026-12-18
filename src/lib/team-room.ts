import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";

export async function confirmRecruitAndCreateRoom(params: {
  postId: string;
  title: string;
  leaderId: string;
  memberIds: string[];
}) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const supabase = createClient() as unknown as SupabaseClient<any>;
  const { postId, title, leaderId, memberIds } = params;

  const { data: room, error: roomError } = await supabase
    .from("team_rooms")
    .insert({ title, created_by: leaderId })
    .select("id")
    .single();
  if (roomError) throw roomError;

  const uniqueIds = Array.from(new Set([leaderId, ...memberIds]));
  const memberRows = uniqueIds.map((userId) => ({
    room_id: room.id,
    user_id: userId,
    role: userId === leaderId ? "leader" : "member",
  }));

  const { error: membersError } = await supabase
    .from("team_members")
    .upsert(memberRows, { onConflict: "room_id,user_id", ignoreDuplicates: true });
  if (membersError) throw membersError;

  const { error: postError } = await supabase
    .from("recruit_posts")
    .update({ status: "confirmed", room_id: room.id })
    .eq("id", postId);
  if (postError) throw postError;

  return room.id as string;
}

export async function sendTeamMessage(params: {
  roomId: string;
  senderId: string;
  content: string;
}) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const supabase = createClient() as unknown as SupabaseClient<any>;
  const trimmed = params.content.trim();
  if (!trimmed) return null;

  const { data, error } = await supabase
    .from("team_messages")
    .insert({
      room_id: params.roomId,
      sender_id: params.senderId,
      content: trimmed,
    })
    .select("id, room_id, sender_id, content, created_at")
    .single();

  if (error) throw error;
  return data;
}