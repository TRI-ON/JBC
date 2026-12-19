"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

interface LogoutButtonProps {
  className?: string;
  redirectTo?: string;
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function LogoutButton({
  className = "",
  redirectTo = "/login",
}: LogoutButtonProps) {
  const router = useRouter();
  const supabase = createClient();

  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) {
      if (wasOpenRef.current) {
        wasOpenRef.current = false;
        triggerRef.current?.focus();
      }
      return;
    }

    wasOpenRef.current = true;
    const prevFocused = document.activeElement as HTMLElement | null;

    const raf = requestAnimationFrame(() => {
      cancelBtnRef.current?.focus();
    });

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (!signingOut) {
          e.preventDefault();
          setOpen(false);
        }
        return;
      }

      if (e.key === "Tab" && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
        ).filter((el) => el.offsetParent !== null);

        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (e.shiftKey) {
          if (document.activeElement === first || !dialogRef.current.contains(document.activeElement)) {
            e.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last || !dialogRef.current.contains(document.activeElement)) {
          e.preventDefault();
          first.focus();
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", handleKeyDown);
      if (prevFocused && !triggerRef.current && prevFocused.isConnected) {
        prevFocused.focus();
      }
    };
  }, [open, signingOut]);

  async function handleLogout() {
    if (signingOut) return;
    setSigningOut(true);
    setError(null);

    try {
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) throw signOutError;

      wasOpenRef.current = false;
      setOpen(false);
      router.replace(redirectTo);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "로그아웃에 실패했습니다."
      );
      setSigningOut(false);
    }
  }

  const dialog =
    open && mounted
      ? createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="logout-modal-title"
            className="fixed inset-0 z-[250000] flex items-center justify-center bg-black/55 px-4 backdrop-blur-[2px]"
            onClick={() => {
              if (!signingOut) setOpen(false);
            }}
          >
            <div
              ref={dialogRef}
              tabIndex={-1}
              className="w-full max-w-[440px] rounded-[20px] border border-white/15 bg-[#13101e]/95 px-7 py-7 text-center shadow-[0_20px_60px_rgba(0,0,0,0.65)] outline-none"
              onClick={(e) => e.stopPropagation()}
            >
              <h2
                id="logout-modal-title"
                className="text-[17px] font-bold tracking-tight text-[#f7f1e3]"
              >
                캠퍼스를 나갈까요?
              </h2>
              <p className="mt-1.5 text-xs text-[#b8b0c4]">
                로그아웃하면 로그인 화면으로 돌아가요.
              </p>

              {error && (
                <p className="mt-3 rounded-lg border border-red-400/30 bg-red-950/60 px-3 py-1.5 text-xs text-red-200">
                  {error}
                </p>
              )}

              <div className="mt-6 grid grid-cols-2 gap-3.5">
                <button
                  ref={cancelBtnRef}
                  type="button"
                  disabled={signingOut}
                  onClick={() => setOpen(false)}
                  className="rounded-[12px] border border-[#5f586e]/70 bg-[#252133] px-4 py-2.5 text-xs font-medium text-[#e6e0ee] transition hover:border-[#8c82a1] hover:bg-[#2f2a40] disabled:opacity-50"
                >
                  더 있을래요
                </button>

                <button
                  type="button"
                  disabled={signingOut}
                  onClick={handleLogout}
                  className="rounded-[12px] bg-gradient-to-b from-[#f3dc9e] via-[#dfb868] to-[#c59642] px-4 py-2.5 text-xs font-semibold text-[#1a140a] shadow-[0_4px_18px_rgba(223,184,104,0.28)] transition hover:brightness-105 active:scale-[0.99] disabled:opacity-60"
                >
                  {signingOut ? "나가는 중..." : "나가기"}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
        aria-label="나가기 (로그아웃)"
        className={`inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#12101d]/85 px-4 py-1.5 text-xs font-medium text-[#f3e5c2] backdrop-blur-sm transition hover:border-white/30 hover:bg-[#1b1729] active:scale-[0.98] ${className}`}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="h-3.5 w-3.5 text-[#e4c47d]"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
          <path d="M3 3v5h5" />
        </svg>
        <span>나가기</span>
      </button>

      {dialog}
    </>
  );
}