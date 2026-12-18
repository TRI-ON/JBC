export type CharacterId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export type EmojiCode =
  | "STUDYING"
  | "ASSIGNMENT"
  | "AFK_PLAZA"
  | "CHEER"
  | "RECRUITING";

export type RecruitStatus = "open" | "confirmed" | "closed";

export interface Profile {
  id: string;
  nickname: string;
  character_id: CharacterId;
  created_at: string;
}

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

export interface TeamRoom {
  id: string;
  title: string;
  created_by: string;
  created_at: string;
}

export interface TeamMessage {
  id: string;
  room_id: string;
  sender_id: string;
  content: string;
  created_at: string;
}

export interface PlayerMovePayload {
  userId: string;
  nickname: string;
  characterId: CharacterId;
  x: number;
  y: number;
  seatId?: string | null;
}

export interface PlayerEmojiPayload {
  userId: string;
  emoji: EmojiCode;
  expiresAt: number;
}