export type RecruitStatus = "open" | "confirmed" | "closed";
export type TeamRole = "leader" | "member";

export interface RecruitPost {
  id: string;
  author_id: string;
  team_name: string;
  project_title: string;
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

export interface TeamRoom {
  id: string;
  title: string;
  created_by: string;
  created_at: string;
}

export interface TeamMember {
  room_id: string;
  user_id: string;
  role: TeamRole;
}

export interface TeamMessage {
  id: string;
  room_id: string;
  sender_id: string;
  content: string;
  created_at: string;
}