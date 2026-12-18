import type { PlazaCheer } from "@/types/plaza";

/** 받는 사람 화면 문구. 학과가 없거나 공백이면 학과 생략 */
export function formatCheerMessage(cheer: PlazaCheer): string {
  const department = cheer.senderDepartment?.trim();
  const who = department
    ? `${department} ${cheer.senderNickname}`
    : cheer.senderNickname;
  return `${who}님이 군고구마를 건넸어요\u00A0🍠`;
}

/** 보낸 사람 화면 문구 */
export const CHEER_SENT_MESSAGE = "군고구마를 건넸어요 🍠";
