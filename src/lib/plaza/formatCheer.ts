import {
  CHEER_TOAST_MAX_NAMES,
  CHEER_TOAST_OVERFLOW_NAMES,
} from "@/constants/plaza";
import type { PlazaCheer } from "@/types/plaza";

/**
 * 받는 사람 화면 문구를 줄바꿈 단위 덩어리로 나눔.
 * cheers는 오래된 순. 같은 사람(닉네임)이 여러 번 보내도 이름은 한 번만.
 *  - 1명: "<학과> <닉네임>님이" (학과 없거나 공백이면 "<닉네임>님이")
 *  - 2~3명: "A님, B님, C님이" (학과 생략)
 *  - 4명 이상: "A님, B님 외 N명이" (가장 최근 2명)
 */
export function formatCheerParts(cheers: PlazaCheer[]): string[] {
  // 보낸 사람별로 가장 최근 응원만 남기되 순서는 최근 도착 순서(오래된 → 최신)
  const bySender = new Map<string, PlazaCheer>();
  for (const cheer of cheers) {
    bySender.delete(cheer.senderNickname);
    bySender.set(cheer.senderNickname, cheer);
  }
  const senders = [...bySender.values()];

  let who: string;
  if (senders.length === 1) {
    const department = senders[0].senderDepartment?.trim();
    who = department
      ? `${department} ${senders[0].senderNickname}님이`
      : `${senders[0].senderNickname}님이`;
  } else if (senders.length <= CHEER_TOAST_MAX_NAMES) {
    who = `${senders.map((s) => `${s.senderNickname}님`).join(", ")}이`;
  } else {
    const recent = senders.slice(-CHEER_TOAST_OVERFLOW_NAMES);
    const others = senders.length - recent.length;
    who = `${recent.map((s) => `${s.senderNickname}님`).join(", ")} 외 ${others}명이`;
  }

  // 🍠 앞은 줄바꿈 안 되는 공백(\u00A0): 이모지가 앞 단어와 항상 같이 다님
  return [who, "군고구마를 건넸어요\u00A0🍠"];
}

/** 받는 사람 화면 문구 (한 줄 문자열) */
export function formatCheerMessage(cheers: PlazaCheer[]): string {
  return formatCheerParts(cheers).join(" ");
}

/** 보낸 사람 화면 문구 */
export const CHEER_SENT_MESSAGE = "군고구마를 건넸어요 🍠";
