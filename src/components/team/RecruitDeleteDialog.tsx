"use client";

import { useEffect, useRef, type RefObject } from "react";
import { createPortal } from "react-dom";
import {
  CHALK_BUTTON_DANGER,
  CHALK_BUTTON_DASHED,
  CHALK_ERROR,
  CHALK_TEXT,
  CHALK_TEXT_DIM,
} from "@/constants/classroom";

interface RecruitDeleteDialogProps {
  open: boolean;
  /** 확인창에 보여줄 글 이름. 예: "팀 이름 · 프로젝트 주제" */
  label: string;
  busy: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: () => void;
  /** 닫힐 때 원래 포커스 요소가 사라졌으면 포커스를 줄 버튼 (예: "+ 모집글 쓰기") */
  returnFocusFallbackRef?: RefObject<HTMLElement | null>;
}

/** 모집글 삭제 확인창 (칠판 스타일). Esc·바깥 클릭으로 닫힘, 열릴 때 "취소"에 포커스 */
export default function RecruitDeleteDialog({
  open,
  label,
  busy,
  error,
  onCancel,
  onConfirm,
  returnFocusFallbackRef,
}: RecruitDeleteDialogProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const cancelRef = useRef<HTMLButtonElement | null>(null);

  // 부모가 다시 렌더링돼도 effect가 다시 돌지 않게, 최신 값은 ref로만 참조
  const onCancelRef = useRef(onCancel);
  const busyRef = useRef(busy);
  useEffect(() => {
    onCancelRef.current = onCancel;
    busyRef.current = busy;
  });

  // 1) 열릴 때 한 번만: 직전 포커스를 기억하고 "취소"에 포커스. 닫히면 되돌림
  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    cancelRef.current?.focus();
    return () => {
      // 삭제 성공으로 그 버튼이 사라졌으면 대신 지정한 버튼으로
      if (previouslyFocused && previouslyFocused.isConnected) {
        previouslyFocused.focus();
      } else {
        returnFocusFallbackRef?.current?.focus();
      }
    };
  }, [open, returnFocusFallbackRef]);

  // 2) 삭제 중에는 버튼이 비활성화돼 포커스가 밖으로 빠지므로, 대화상자 자체에 포커스 유지
  useEffect(() => {
    if (open && busy) dialogRef.current?.focus();
  }, [open, busy]);

  // 3) Esc로 닫기 + Tab/Shift+Tab을 대화상자 안에서만 돌게 (포커스 이동과 분리된 effect)
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (!busyRef.current) onCancelRef.current();
        return;
      }
      if (e.key !== "Tab") return;
      const dialog = dialogRef.current;
      if (!dialog) return;
      const focusables = Array.from(
        dialog.querySelectorAll<HTMLElement>("button:not([disabled])")
      );
      if (focusables.length === 0) {
        e.preventDefault();
        dialog.focus();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (!dialog.contains(active) || active === dialog) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      } else if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  if (!open) return null;

  // 칠판(transform 걸린 영역) 밖, body에 띄워서 화면 전체를 덮게
  return createPortal(
    <div
      className="classroom-cursor chalk-font fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
      onClick={() => {
        if (!busy) onCancel();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="recruit-delete-title"
        aria-describedby="recruit-delete-desc"
        onClick={(e) => e.stopPropagation()}
        className={`chalk-border w-full max-w-sm outline-none rounded-xl bg-[#1f3b2f] p-6 shadow-2xl shadow-black/60 lg:max-w-md lg:p-8 ${CHALK_TEXT}`}
      >
        <h2 id="recruit-delete-title" className="text-xl font-bold lg:text-2xl">
          모집글을 지울까요?
        </h2>
        <p
          id="recruit-delete-desc"
          className={`mt-2 text-sm leading-relaxed break-keep lg:text-base ${CHALK_TEXT_DIM}`}
        >
          '{label}' 모집글과 참가 신청이 함께 지워져요.
          <br />
          지운 글은 되돌릴 수 없어요.
        </p>

        {error && <div className={`mt-3 ${CHALK_ERROR}`}>{error}</div>}

        <div className="mt-6 flex justify-end gap-2">
          <button
            ref={cancelRef}
            type="button"
            disabled={busy}
            onClick={onCancel}
            className={`${CHALK_BUTTON_DASHED} px-5 py-2.5 text-sm text-[#f4f1e6] lg:text-base`}
          >
            취소
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`${CHALK_BUTTON_DANGER} px-5 py-2.5 text-sm lg:text-base`}
          >
            {busy ? "삭제 중..." : "삭제하기"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
