"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PlazaScene from "@/components/plaza/PlazaScene";
import { UI_BUTTON_BG, UI_ACCENT, UI_ACCENT_TEXT } from "@/constants/plaza";
import {
  PlazaActionError,
  usePlazaPresence,
  type PlazaActionErrorCode,
  type PlazaSelf,
} from "@/hooks/usePlazaPresence";
import { createClient } from "@/lib/supabase/client";
import type { Seat } from "@/constants/seats";
import type { PlazaStatus } from "@/types/plaza";
import LogoutButton from "@/components/auth/LogoutButton";
import PlazaTopBar from "@/components/plaza/PlazaTopBar";

/** 광장 서버 ID (채널 server:main) */
const SERVER_ID = "main";
const TOAST_MS = 2_500;

const ACTION_ERROR_TEXT: Record<PlazaActionErrorCode, string> = {
  NOT_READY: "아직 광장에 들어가는 중이에요",
  SEAT_TAKEN: "이미 다른 분이 앉아 있어요",
  NO_BENCH: "앉을 수 있는 벤치가 아니에요",
  TOO_FAST: "조금만 천천히 눌러 주세요",
  NO_TARGET: "지금 광장에 없는 분이에요",
  EMPTY: "보낼 내용을 입력해 주세요",
  CHAT_CONNECTING: "채팅에 연결하는 중이에요. 잠시 뒤 다시 보내 주세요",
};

export default function HomePage() {
  const router = useRouter();
  const [self, setSelf] = useState<PlazaSelf | null>(null);
  const [loadError, setLoadError] = useState(false);

  // 로그인 사용자 + 프로필(닉네임·학과). 없으면 로그인 화면으로
  useEffect(() => {
    let cancelled = false;
    const supabase = createClient();
    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (cancelled) return;
      if (!user) {
        router.replace("/login");
        return;
      }
      const { data: profile, error } = await supabase
        .from("profiles")
        .select("nickname, department")
        .eq("id", user.id)
        .maybeSingle();
      if (cancelled) return;
      if (error) {
        setLoadError(true);
        return;
      }
      const nickname = profile?.nickname?.trim();
      if (!nickname) {
        router.replace("/login");
        return;
      }
      setSelf({
        userId: user.id,
        nickname,
        department: profile?.department ?? null,
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [router]);

  const plaza = usePlazaPresence(SERVER_ID, self);

  // 화면 아래 짧은 안내 (행동 실패 / 벤치를 뺏김)
  const [toast, setToast] = useState<{ text: string; id: number } | null>(null);
  const showToast = (text: string) => setToast({ text, id: Date.now() });
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const { notice, dismissNotice } = plaza;
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => {
      setToast({ text: "방금 다른 분이 먼저 앉았어요", id: notice.id });
      dismissNotice();
    }, 0);
    return () => clearTimeout(timer);
  }, [notice, dismissNotice]);

  const handleStatusChange = (status: PlazaStatus) => {
    tryAction(() => plaza.setStatus(status));
  };

  // 행동 실패(PlazaActionError)는 토스트로 알리고 false
  const tryAction = (action: () => void): boolean => {
    try {
      action();
      return true;
    } catch (e) {
      if (e instanceof PlazaActionError) {
        showToast(ACTION_ERROR_TEXT[e.code]);
        return false;
      }
      throw e;
    }
  };

  const handleCheer = (targetUserId: string) => {
    tryAction(() => plaza.sendCheer(targetUserId));
  };
  const handleClaimBench = (seatId: Seat["id"]) => {
    tryAction(() => plaza.claimBench(seatId));
  };
  const handleStandUp = () => {
    tryAction(() => plaza.standUp());
  };
  const handleSendChat = (text: string) => tryAction(() => plaza.sendChat(text));

  // 벤치에 앉아 있으면 하단에 채팅 입력창이 더 있으므로 토스트를 그만큼 올림
  const onBench =
    plaza.users.find((u) => u.userId === self?.userId)?.seatId.startsWith("bench-") ?? false;

  const overlay = loadError
    ? { title: "광장 정보를 불러오지 못했어요", body: "잠시 뒤 새로고침해 주세요." }
    : plaza.connection === "full"
      ? {
          title: "광장이 가득 찼어요",
          body: `지금 ${plaza.capacity}명이 모여 있어요. 자리가 나면 자동으로 들어가요.`,
        }
      : plaza.connection === "replaced"
        ? {
            title: "다른 곳에서 접속했어요",
            body: "이 화면은 연결이 끊겼어요.",
            action: { label: "여기서 다시 접속", onClick: plaza.reconnect },
          }
        : plaza.connection === "error"
          ? {
              title: "광장 연결이 끊겼어요",
              body: "네트워크를 확인한 뒤 다시 접속해 주세요.",
              action: { label: "다시 접속", onClick: plaza.reconnect },
            }
          : null;

  return (
    <div className="relative h-dvh w-screen overflow-hidden">
      <PlazaScene
        users={plaza.users}
        myUserId={self?.userId ?? ""}
        onStatusChange={handleStatusChange}
        onCheer={handleCheer}
        cheers={plaza.cheers}
        onCheerShown={plaza.cheerShown}
        onClaimBench={handleClaimBench}
        onStandUp={handleStandUp}
        chats={plaza.chats}
        onChatShown={plaza.chatShown}
        onSendChat={handleSendChat}
        canChat={plaza.canChat}
        onGoRecruit={() => router.push("/recruit")}
      />

      {/* 위쪽 모서리 버튼: 접속자 수 + 팀원 모집(왼쪽), 나가기(오른쪽) */}
      <PlazaTopBar
        connection={plaza.connection}
        count={plaza.count}
        capacity={plaza.capacity}
        onRecruit={() => router.push("/recruit")}
        right={!overlay ? <LogoutButton /> : null}
      />

      {/* 안내 토스트: 하단 상태 버튼(앉아 있으면 채팅 입력창) 바로 위 */}
      {toast && (
        <div
          key={toast.id}
          role="status"
          className={`pointer-events-none absolute inset-x-0 z-[10001] flex justify-center px-4 ${
            onBench
              ? "bottom-[calc(max(1rem,env(safe-area-inset-bottom))+7.5rem)]"
              : "bottom-[calc(max(1rem,env(safe-area-inset-bottom))+4rem)]"
          }`}
        >
          <span
            className="plaza-note inline-flex items-center gap-1.5 text-sm font-medium text-[#f4f1e6]"
            style={{ "--note-ms": `${TOAST_MS}ms` } as React.CSSProperties}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="h-4 w-4 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="10" />
              <path d="M12 16v-4" />
              <path d="M12 8h.01" />
            </svg>
            {toast.text}
          </span>
        </div>
      )}

      {overlay && (
        <div className="absolute inset-0 z-[300000] flex items-center justify-center bg-black/55 px-6 backdrop-blur-sm">
          <div
            role="alertdialog"
            aria-labelledby="plaza-overlay-title"
            className="max-w-sm rounded-2xl px-6 py-5 text-center text-white"
            style={{ background: "rgba(74, 52, 38, 0.9)" }}
          >
            <h2 id="plaza-overlay-title" className="text-lg font-semibold">
              {overlay.title}
            </h2>
            <p className="mt-2 text-sm text-white/80">{overlay.body}</p>
            {"action" in overlay && overlay.action && (
              <button
                type="button"
                onClick={overlay.action.onClick}
                className="mt-4 min-h-11 rounded-full px-5 py-2 font-medium"
                style={{ background: UI_ACCENT, color: UI_ACCENT_TEXT }}
              >
                {overlay.action.label}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}