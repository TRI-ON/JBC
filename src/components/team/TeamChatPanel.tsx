"use client";

import { useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import type { TeamMessage } from "@/types/team";
import {
  CHALK_BUTTON_PRIMARY,
  CHALK_CARD,
  CHALK_ERROR_TEXT,
  CHALK_INPUT,
  CHALK_TEXT,
  CHALK_TEXT_DIM,
} from "@/constants/classroom";

interface TeamChatPanelProps {
  roomId: string;
  currentUserId: string;
  currentNickname: string;
  currentDepartment: string | null;
  initialMessages: TeamMessage[];
}

const MESSAGES_TABLE = "messages";

export default function TeamChatPanel({
  roomId,
  currentUserId,
  currentNickname,
  currentDepartment,
  initialMessages,
}: TeamChatPanelProps) {
  const supabase = createClient();

  const [messages, setMessages] = useState<TeamMessage[]>(initialMessages);
  const [content, setContent] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);

  useEffect(() => {
    const channel = supabase
      .channel(`team:${roomId}`)
      .on("broadcast", { event: "chat" }, ({ payload }) => {
        const incoming = payload as Partial<TeamMessage> | null | undefined;
        if (
          !incoming ||
          typeof incoming.id !== "string" ||
          typeof incoming.sender_id !== "string" ||
          typeof incoming.content !== "string"
        ) {
          return;
        }

        const hasValidNickname =
          incoming.sender_nickname === undefined ||
          incoming.sender_nickname === null ||
          typeof incoming.sender_nickname === "string";
        const hasValidDepartment =
          incoming.sender_department === undefined ||
          incoming.sender_department === null ||
          typeof incoming.sender_department === "string";

        if (!hasValidNickname || !hasValidDepartment) {
          return;
        }

        const normalized: TeamMessage = {
          ...(incoming as TeamMessage),
          sender_nickname: incoming.sender_nickname ?? null,
          sender_department: incoming.sender_department ?? null,
        };

        setMessages((prev) => {
          if (prev.some((m) => m.id === normalized.id)) return prev;
          return [...prev, normalized];
        });
      })
      .subscribe();

    channelRef.current = channel;

    return () => {
      channelRef.current = null;
      supabase.removeChannel(channel);
    };
  }, [roomId, supabase]);

  useEffect(() => {
    // scrollIntoView는 바깥(고정된) 칠판 화면까지 밀어 올리므로, 채팅 목록 안에서만 스크롤
    const el = listRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages.length]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = content.trim();
    if (!trimmed || sending) return;

    setSendError(null);
    setSending(true);
    try {
      const { data, error } = await (supabase.from(MESSAGES_TABLE as any) as any)
        .insert({
          room_id: roomId,
          sender_id: currentUserId,
          content: trimmed,
        })
        .select("*")
        .single();

      if (error) throw error;

      const saved: TeamMessage = {
        ...(data as TeamMessage),
        sender_nickname: currentNickname,
        sender_department: currentDepartment,
      };

      setMessages((prev) =>
        prev.some((m) => m.id === saved.id) ? prev : [...prev, saved]
      );

      const channel = channelRef.current ?? supabase.channel(`team:${roomId}`);
      await channel.send({
        type: "broadcast",
        event: "chat",
        payload: saved,
      });

      setContent("");
    } catch {
      // 전송 실패: 입력한 글은 그대로 두고 안내만 보여줌
      setSendError("메시지를 보내지 못했어요. 다시 시도해 주세요.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div
      className={`${CHALK_CARD} flex h-[60dvh] min-h-0 flex-col overflow-hidden wide:h-full wide:max-h-full ${CHALK_TEXT}`}
    >
      <div
        ref={listRef}
        className="min-h-0 flex-1 chalk-scroll space-y-3 overflow-y-auto overscroll-contain p-4"
      >
        {messages.length === 0 ? (
          <p className={`text-center text-sm lg:text-base ${CHALK_TEXT_DIM}`}>
            아직 메시지가 없습니다. 첫 메시지를 남겨보세요!
          </p>
        ) : (
          messages.map((msg) => {
            const isMine = msg.sender_id === currentUserId;
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isMine ? "items-end" : "items-start"}`}
              >
                <span className={`mb-0.5 text-xs lg:text-sm ${CHALK_TEXT_DIM}`}>
                  {msg.sender_department
                    ? `${msg.sender_nickname ?? ""} · ${msg.sender_department}`
                    : msg.sender_nickname ?? "팀원"}
                </span>
                <div
                  className={`max-w-[75%] rounded-2xl px-3.5 py-2 text-sm [overflow-wrap:anywhere] lg:text-base ${
                    isMine
                      ? "bg-gradient-to-r from-(--login-cream) via-(--login-gold) to-(--login-gold-deep) text-[#2a1d0b]"
                      : "chalk-border bg-[#f4f1e6]/[0.06]"
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            );
          })
        )}
      </div>

      <form
        onSubmit={handleSend}
        className="flex shrink-0 gap-2 border-t border-dashed border-[#f4f1e6]/30 p-3"
      >
        <input
          type="text"
          maxLength={500}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="채팅을 입력하세요"
          className={`${CHALK_INPUT} flex-1`}
        />
        <button
          type="submit"
          disabled={sending || !content.trim()}
          className={`${CHALK_BUTTON_PRIMARY} px-5 py-2.5 text-sm lg:text-base`}
        >
          전송
        </button>
      </form>

      {sendError && (
        <p
          role="alert"
          className={`shrink-0 px-4 pb-3 text-xs lg:text-sm ${CHALK_ERROR_TEXT}`}
        >
          {sendError}
        </p>
      )}
    </div>
  );
}