"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { createRecruitPost } from "@/lib/team-room";
import type { RecruitPost } from "@/types/team";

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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-6 shadow-lg">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-neutral-900">팀원 모집합니다</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-sm text-neutral-500 hover:text-neutral-800"
          >
            닫기
          </button>
        </div>

        {error && (
          <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-sm font-medium text-neutral-700">
              팀 이름 *
            </label>
            <input
              type="text"
              required
              maxLength={40}
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              placeholder="예: 모닥불 해커톤팀"
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-amber-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-neutral-700">
              프로젝트 주제 *
            </label>
            <input
              type="text"
              required
              maxLength={80}
              value={projectTitle}
              onChange={(e) => setProjectTitle(e.target.value)}
              placeholder="예: 캠퍼스 광장 실시간 스터디 앱"
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-amber-500"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="block text-sm font-medium text-neutral-700">
                한 줄 설명 (20자 이내)
              </label>
              <span className="text-xs text-neutral-400">{summaryLength}/20</span>
            </div>
            <input
              type="text"
              maxLength={20}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="예: 주 2회 도서관 스터디"
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-amber-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-neutral-700">
              모집 인원 (작성자 포함)
            </label>
            <input
              type="number"
              min={2}
              max={12}
              value={capacity}
              onChange={(e) => setCapacity(Number(e.target.value) || 2)}
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-amber-500"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-neutral-200 px-4 py-2 text-sm text-neutral-600 hover:bg-neutral-50"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
            >
              {submitting ? "등록 중..." : "모집 등록"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}