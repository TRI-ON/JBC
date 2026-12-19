"use client";

import { useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import type { TeamMessage } from "@/types/team";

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
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);

  useEffect(() => {
    const channel = supabase
      .channel(`team:${roomId}`)
      .on("broadcast", { event: "chat" }, ({ payload }) => {
        const incoming = payload as TeamMessage;
        if (
          typeof incoming?.id !== "string" ||
          typeof incoming.sender_id !== "string" ||
          typeof incoming.content !== "string"
        ) {
          return;
        }
        setMessages((prev) => {
          if (prev.some((m) => m.id === incoming.id)) return prev;
          return [...prev, incoming];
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
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = content.trim();
    if (!trimmed || sending) return;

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
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex h-[460px] flex-col rounded-2xl border border-neutral-200 bg-white shadow-sm">
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <p className="text-center text-xs text-neutral-400">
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
                <span className="mb-0.5 text-[11px] text-neutral-500">
                  {msg.sender_department
                    ? `${msg.sender_department} ${msg.sender_nickname ?? ""}`
                    : msg.sender_nickname ?? "팀원"}
                </span>
                <div
                  className={`max-w-[75%] rounded-2xl px-3.5 py-2 text-sm ${
                    isMine
                      ? "bg-amber-600 text-white"
                      : "bg-neutral-100 text-neutral-900"
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      <form
        onSubmit={handleSend}
        className="flex gap-2 border-t border-neutral-200 p-3"
      >
        <input
          type="text"
          maxLength={500}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="팀플 채팅을 입력하세요..."
          className="flex-1 rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-amber-500"
        />
        <button
          type="submit"
          disabled={sending || !content.trim()}
          className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
        >
          전송
        </button>
      </form>
    </div>
  );
}