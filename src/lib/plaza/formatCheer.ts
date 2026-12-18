import type { PlazaCheer } from "@/types/plaza";

/** 받는 사람 화면 문구를 줄바꿈 단위 두 덩어리로 나눔 (앞 덩어리 뒤에 "외 N명" 같은 덩어리가 늘어나도 같은 구조로 사용) */
export function formatCheerParts(cheer: PlazaCheer): string[] {
  const department = cheer.senderDepartment?.trim();
  const who = department
    ? `${department} ${cheer.senderNickname}`
    : cheer.senderNickname;
  // 🍠 앞은 줄바꿈 안 되는 공백(\u00A0): 이모지가 앞 단어와 항상 같이 다님
  return [`${who}님이`, "군고구마를 건넸어요\u00A0🍠"];
}

/** 받는 사람 화면 문구 (한 줄 문자열). 학과가 없거나 공백이면 학과 생략 */
export function formatCheerMessage(cheer: PlazaCheer): string {
  return formatCheerParts(cheer).join(" ");
}

/** 보낸 사람 화면 문구 */
export const CHEER_SENT_MESSAGE = "군고구마를 건넸어요 🍠";
