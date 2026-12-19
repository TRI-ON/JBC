import type { Seat } from "@/constants/seats";

/** 광장에서 유저가 표시하는 상태 (표시 이름은 constants/plaza.ts에서 관리) */
export type PlazaStatus = "study" | "assignment" | "rest";

export interface PlazaUser {
  userId: string;
  nickname: string;
  /** 학과 없음 허용 */
  department: string | null;
  /** seats.ts의 id */
  seatId: Seat["id"];
  /** 입장 직후 상태 없음(null) 허용 */
  status: PlazaStatus | null;
  /** 접속 시각 (ms, Date.now()) */
  joinedAt: number;
  /** 현재 자리에 앉은 시각 (ms, Date.now()) */
  seatedAt: number;
  tabId: string;
}

/**
 * 나에게 온 응원(🍠). payload는 docs/schema.md의 cheer 이벤트 기준이며
 * 보낸 사람 userId는 포함하지 않음. id는 화면 표시·제거용 (수신 측에서 부여)
 */
export interface PlazaCheer {
  id: string;
  targetUserId: string;
  senderNickname: string;
  /** 학과 없음 허용 */
  senderDepartment: string | null;
}
