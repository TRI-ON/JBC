"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { createClient } from "@/lib/supabase/client";
import { createRecruitPost } from "@/lib/team-room";
import type { RecruitPost } from "@/types/team";
import {
  CHALK_BUTTON_PRIMARY,
  CHALK_BUTTON_SECONDARY,
  CHALK_ERROR,
  CHALK_INPUT,
  CHALK_TEXT,
  CHALK_TEXT_DIM,
} from "@/constants/classroom";

interface RecruitModalProps {
  open: boolean;
  authorId: string;
  onClose: () => void;
  onCreated?: (post: RecruitPost) => void;
}

export default function RecruitModal({
  open,
  authorId,
  onClose,
  onCreated,
}: RecruitModalProps) {
  const supabase = createClient();

  const [teamName, setTeamName] = useState("");
  const [projectTitle, setProjectTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [capacity, setCapacity] = useState(4);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const summaryLength = Array.from(summary).length;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!teamName.trim() || !projectTitle.trim()) {
      setError("팀 이름과 프로젝트 주제를 입력해 주세요.");
      return;
    }

    if (Array.from(summary.trim()).length > 20) {
      setError("한 줄 설명은 20자 이내로 입력해 주세요.");
      return;
    }

    setSubmitting(true);
    try {
      const created = await createRecruitPost(supabase, {
        authorId,
        teamName,
        projectTitle,
        summary: summary.trim() || null,
        capacity,
      });
      setTeamName("");
      setProjectTitle("");
      setSummary("");
      setCapacity(4);
      onCreated?.(created);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "모집 공지 등록에 실패했습니다."
      );
    } finally {
      setSubmitting(false);
    }
  }

  // 칠판(transform 걸린 영역) 밖, body에 띄워서 화면 전체를 덮게
  return createPortal(
    <div className="classroom-cursor fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]">
      <div
        className={`w-full max-w-md rounded-xl border-2 border-dashed border-[#f4f1e6]/45 bg-[#1f3b2f] p-6 shadow-2xl shadow-black/60 lg:max-w-lg lg:p-8 ${CHALK_TEXT}`}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold tracking-wide lg:text-2xl">
            팀원 모집합니다
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="flex h-8 w-8 items-center justify-center rounded-md text-xl leading-none text-[#f4f1e6]/65 transition hover:bg-[#f4f1e6]/10 hover:text-[#f4f1e6]"
          >
            ×
          </button>
        </div>

        {error && <div className={`mt-3 ${CHALK_ERROR}`}>{error}</div>}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-sm font-medium lg:text-base">
              팀 이름 *
            </label>
            <input
              type="text"
              required
              maxLength={40}
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              placeholder="예: 모닥불 해커톤팀"
              className={`mt-1 ${CHALK_INPUT}`}
            />
          </div>

          <div>
            <label className="block text-sm font-medium lg:text-base">
              프로젝트 주제 *
            </label>
            <input
              type="text"
              required
              maxLength={80}
              value={projectTitle}
              onChange={(e) => setProjectTitle(e.target.value)}
              placeholder="예: 캠퍼스 광장 실시간 스터디 앱"
              className={`mt-1 ${CHALK_INPUT}`}
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="block text-sm font-medium lg:text-base">
                한 줄 설명 (20자 이내)
              </label>
              <span className={`text-xs lg:text-sm ${CHALK_TEXT_DIM}`}>
                {summaryLength}/20
              </span>
            </div>
            <input
              type="text"
              maxLength={20}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="예: 주 2회 도서관 스터디"
              className={`mt-1 ${CHALK_INPUT}`}
            />
          </div>

          <div>
            <label className="block text-sm font-medium lg:text-base">
              모집 인원 (작성자 포함)
            </label>
            <div
              className={`mt-1 flex items-center gap-1 !px-1.5 focus-within:border-(--login-gold)/70 focus-within:bg-[#f4f1e6]/10 ${CHALK_INPUT}`}
            >
              <button
                type="button"
                aria-label="모집 인원 줄이기"
                disabled={capacity <= 2}
                onClick={() => setCapacity((c) => Math.max(2, c - 1))}
                className="flex h-7 w-8 items-center justify-center rounded-md text-lg leading-none text-[#f4f1e6]/80 transition hover:text-white disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:text-[#f4f1e6]/80"
              >
                −
              </button>
              <div className="flex flex-1 items-center justify-center gap-0.5">
                <input
                  type="number"
                  min={2}
                  max={12}
                  value={capacity}
                  onChange={(e) => setCapacity(Number(e.target.value) || 2)}
                  aria-label="모집 인원"
                  className="w-[2.5ch] bg-transparent text-right text-[#f4f1e6] outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                />
                <span>명</span>
              </div>
              <button
                type="button"
                aria-label="모집 인원 늘리기"
                disabled={capacity >= 12}
                onClick={() => setCapacity((c) => Math.min(12, c + 1))}
                className="flex h-7 w-8 items-center justify-center rounded-md text-lg leading-none text-[#f4f1e6]/80 transition hover:text-white disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:text-[#f4f1e6]/80"
              >
                +
              </button>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className={`${CHALK_BUTTON_SECONDARY} px-4 py-2 text-sm lg:text-base`}
            >
              취소
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`${CHALK_BUTTON_PRIMARY} px-4 py-2 text-sm lg:text-base`}
            >
              {submitting ? "등록 중..." : "모집 등록"}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
