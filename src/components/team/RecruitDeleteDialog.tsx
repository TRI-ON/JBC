"use client";

import { useEffect, useRef } from "react";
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
}

/** 모집글 삭제 확인창 (칠판 스타일). Esc·바깥 클릭으로 닫힘, 열릴 때 "취소"에 포커스 */
export default function RecruitDeleteDialog({
  open,
  label,
  busy,
  error,
  onCancel,
  onConfirm,
}: RecruitDeleteDialogProps) {
  const cancelRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    cancelRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onCancel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, busy, onCancel]);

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
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="recruit-delete-title"
        aria-describedby="recruit-delete-desc"
        onClick={(e) => e.stopPropagation()}
        className={`chalk-border w-full max-w-sm rounded-xl bg-[#1f3b2f] p-6 shadow-2xl shadow-black/60 lg:max-w-md lg:p-8 ${CHALK_TEXT}`}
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
