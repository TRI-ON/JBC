export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type RoomType = "plaza" | "chat" | "team";
export type RoomMemberRole = "owner" | "member";
export type UserStatus = "STUDYING" | "ASSIGNMENT" | "AFK_PLAZA";

export interface PlazaPresence {
  userId: string;
  nickname: string;
  department: string | null;
  seatId: string;
  status: UserStatus | null;
  joinedAt: string;
  seatedAt: string;
  tabId: string;
}

export interface CheerEventPayload {
  targetUserId: string;
  senderNickname: string;
  senderDepartment: string | null;
}

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          nickname: string;
          department: string | null;
          avatar_key: string;
          created_at: string;
          username: string | null;
        };
        Insert: {
          id: string;
          nickname: string;
          department?: string | null;
          avatar_key?: string;
          created_at?: string;
          username?: string | null;
        };
        Update: {
          id?: string;
          nickname?: string;
          department?: string | null;
          avatar_key?: string;
          created_at?: string;
          username?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "profiles_id_fkey";
            columns: ["id"];
            isOneToOne: true;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      rooms: {
        Row: {
          id: string;
          name: string;
          type: RoomType;
          description: string | null;
          invite_code: string | null;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          type: RoomType;
          description?: string | null;
          invite_code?: string | null;
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          type?: RoomType;
          description?: string | null;
          invite_code?: string | null;
          created_by?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "rooms_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      room_members: {
        Row: {
          room_id: string;
          user_id: string;
          role: RoomMemberRole;
          joined_at: string;
        };
        Insert: {
          room_id: string;
          user_id: string;
          role?: RoomMemberRole;
          joined_at?: string;
        };
        Update: {
          room_id?: string;
          user_id?: string;
          role?: RoomMemberRole;
          joined_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "room_members_room_id_fkey";
            columns: ["room_id"];
            isOneToOne: false;
            referencedRelation: "rooms";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "room_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      messages: {
        Row: {
          id: string;
          room_id: string;
          sender_id: string;
          content: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          room_id: string;
          sender_id: string;
          content: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          room_id?: string;
          sender_id?: string;
          content?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "messages_room_id_fkey";
            columns: ["room_id"];
            isOneToOne: false;
            referencedRelation: "rooms";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "messages_sender_id_fkey";
            columns: ["sender_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: {
      room_type: RoomType;
      room_member_role: RoomMemberRole;
    };
    CompositeTypes: Record<string, never>;
  };
}

// 편의용 별칭
export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type ProfileInsert = Database["public"]["Tables"]["profiles"]["Insert"];
export type ProfileUpdate = Database["public"]["Tables"]["profiles"]["Update"];

export type Room = Database["public"]["Tables"]["rooms"]["Row"];
export type RoomInsert = Database["public"]["Tables"]["rooms"]["Insert"];
export type RoomUpdate = Database["public"]["Tables"]["rooms"]["Update"];

export type RoomMember = Database["public"]["Tables"]["room_members"]["Row"];
export type RoomMemberInsert = Database["public"]["Tables"]["room_members"]["Insert"];

export type Message = Database["public"]["Tables"]["messages"]["Row"];
export type MessageInsert = Database["public"]["Tables"]["messages"]["Insert"];

// 채팅 UI에서 작성자 정보를 같이 붙일 때 유용한 조합 타입
export type MessageWithSender = Message & {
  sender: Pick<Profile, "id" | "nickname" | "department" | "avatar_key"> | null;
};

export function formatCheerSenderLabel(
  nickname: string,
  department?: string | null
): string {
  const cleanDepartment = department?.trim();
  return cleanDepartment ? `${cleanDepartment} ${nickname}` : nickname;
}