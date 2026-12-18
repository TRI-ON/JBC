import type { Seat } from "@/constants/seats";

/** 광장에서 유저가 표시하는 상태 (표시 이름은 constants/plaza.ts에서 관리) */
export type PlazaStatus = "status1" | "status2" | "status3";

export interface PlazaUser {
  userId: string;
  nickname: string;
  department: string;
  /** seats.ts의 id */
  seatId: Seat["id"];
  status: PlazaStatus;
  /** 접속 시각 (ms, Date.now()) */
  joinedAt: number;
  /** 현재 자리에 앉은 시각 (ms, Date.now()) */
  seatedAt: number;
  tabId: string;
}
