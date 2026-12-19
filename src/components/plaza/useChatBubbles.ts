"use client";

import { useEffect, useMemo, useRef } from "react";
import { CHAT_BUBBLE_MS } from "@/constants/plaza";
import type { PlazaChat } from "@/hooks/usePlazaPresence";

/**
 * 말풍선: 한 사람당 가장 최근 채팅 1개만.
 * - 같은 사람의 이전 채팅은 바로 onChatShown (목록에서 빠짐)
 * - 최신 채팅은 CHAT_BUBBLE_MS 뒤 onChatShown
 * 반환값: userId → 지금 보여줄 채팅
 */
export function useChatBubbles(
  chats: PlazaChat[],
  onChatShown: (chatId: string) => void,
): Map<string, PlazaChat> {
  const latest = useMemo(() => {
    const map = new Map<string, PlazaChat>();
    for (const chat of chats) map.set(chat.userId, chat); // 뒤에 온 것이 최신
    return map;
  }, [chats]);

  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const shownRef = useRef(onChatShown);
  useEffect(() => {
    shownRef.current = onChatShown;
  }, [onChatShown]);

  useEffect(() => {
    const keep = new Set<string>();
    for (const chat of latest.values()) keep.add(chat.id);

    for (const chat of chats) {
      if (!keep.has(chat.id)) shownRef.current(chat.id);
    }
    for (const [id, timer] of timers.current) {
      if (keep.has(id)) continue;
      clearTimeout(timer);
      timers.current.delete(id);
    }
    for (const id of keep) {
      if (timers.current.has(id)) continue;
      timers.current.set(
        id,
        setTimeout(() => {
          timers.current.delete(id);
          shownRef.current(id);
        }, CHAT_BUBBLE_MS),
      );
    }
  }, [chats, latest]);

  useEffect(() => {
    const map = timers.current;
    return () => {
      for (const timer of map.values()) clearTimeout(timer);
      map.clear();
    };
  }, []);

  return latest;
}
