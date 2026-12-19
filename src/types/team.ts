export type RecruitStatus = "open" | "confirmed" | "closed";
export type TeamMemberRole = "leader" | "member";

export interface RecruitPost {
  id: string;
  author_id: string;
  team_name: string;
  project_title: string;
  summary: string | null;
  capacity: number;
  status: RecruitStatus;
  room_id: string | null;
  created_at: string;
}

export interface RecruitMember {
  post_id: string;
  user_id: string;
  joined_at: string;
}

export interface RecruitPostWithMeta extends RecruitPost {
  author_nickname?: string | null;
  author_department?: string | null;
  member_ids: string[];
  member_count: number;
}

export interface TeamRoom {
  id: string;
  title: string;
  created_by: string;
  created_at: string;
}

export interface TeamMember {
  room_id: string;
  user_id: string;
  role: TeamMemberRole;
  nickname?: string | null;
  department?: string | null;
}

export interface TeamMessage {
  id: string;
  room_id: string;
  sender_id: string;
  content: string;
  created_at: string;
  sender_nickname?: string | null;
  sender_department?: string | null;
}