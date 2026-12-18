export type CharacterPose = "stand" | "sit";
export type CharacterDirection = "front" | "back" | "left" | "right";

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
  x: number;
  y: number;
  pose: CharacterPose;
  direction: CharacterDirection;
  seatId?: string | null;
}

export interface PlayerEmojiPayload {
  userId: string;
  emoji: EmojiCode;
  expiresAt: number;
}