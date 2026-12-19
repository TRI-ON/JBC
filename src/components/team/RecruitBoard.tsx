"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  confirmRecruitAndCreateRoom,
  fetchRecruitPostsWithMeta,
  joinRecruitPost,
  leaveRecruitPost,
} from "@/lib/team-room";
import type { RecruitPostWithMeta } from "@/types/team";
import RecruitModal from "./RecruitModal";

interface RecruitBoardProps {
  currentUserId: string;
}

export default function RecruitBoard({ currentUserId }: RecruitBoardProps) {
  const router = useRouter();
  const supabase = createClient();

  const [posts, setPosts] = useState<RecruitPostWithMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyPostId, setBusyPostId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadPosts = useCallback(async () => {
    try {
      setError(null);
      const list = await fetchRecruitPostsWithMeta(supabase);
      setPosts(list);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "모집 공지를 불러오지 못했습니다."
      );
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadPosts();

    const channel = supabase
      .channel("recruit-posts-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "recruit_posts" },
        () => {
          loadPosts();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "recruit_members" },
        () => {
          loadPosts();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadPosts, supabase]);

  async function handleToggleJoin(post: RecruitPostWithMeta) {
    setBusyPostId(post.id);
    setError(null);
    try {
      const isJoined = post.member_ids.includes(currentUserId);
      if (isJoined) {
        if (post.author_id === currentUserId) {
          throw new Error("모집 작성자는 참가 취소할 수 없습니다.");
        }
        await leaveRecruitPost(supabase, post.id, currentUserId);
      } else {
        if (post.member_count >= post.capacity) {
          throw new Error("모집 정원이 가득 찼습니다.");
        }
        await joinRecruitPost(supabase, post.id, currentUserId);
      }
      await loadPosts();
    } catch (err) {
      setError(err instanceof Error ? err.message : "처리에 실패했습니다.");
    } finally {
      setBusyPostId(null);
    }
  }

  async function handleConfirm(post: RecruitPostWithMeta) {
    setBusyPostId(post.id);
    setError(null);
    try {
      const { roomId } = await confirmRecruitAndCreateRoom(supabase, post.id);
      router.push(`/team/${roomId}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "모집 확정에 실패했습니다."
      );
    } finally {
      setBusyPostId(null);
    }
  }

  return (
    <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-neutral-900">팀원 모집 공지</h2>
          <p className="text-xs text-neutral-500">
            인원이 차면 팀플 서버가 생성됩니다.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700"
        >
          팀원 모집합니다
        </button>
      </div>

      {error && (
        <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <p className="mt-4 text-xs text-neutral-400">모집 공지를 불러오는 중...</p>
      ) : posts.length === 0 ? (
        <p className="mt-4 text-xs text-neutral-400">
          아직 등록된 모집 공지가 없습니다.
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {posts.map((post) => {
            const isJoined = post.member_ids.includes(currentUserId);
            const isAuthor = post.author_id === currentUserId;
            const isFull = post.member_count >= post.capacity;
            const isBusy = busyPostId === post.id;

            return (
              <li
                key={post.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 p-3.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm text-neutral-900">
                      {post.team_name}
                    </span>
                    <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] font-medium text-neutral-600">
                      {post.member_count}/{post.capacity}명
                    </span>
                    <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                      {post.status}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-neutral-600">
                    {post.project_title}
                  </p>
                  {post.summary && (
                    <p className="mt-0.5 truncate text-xs text-neutral-500">
                      {post.summary}
                    </p>
                  )}
                  <p className="mt-0.5 text-[11px] text-neutral-400">
                    작성자: {post.author_nickname ?? "익명"}
                    {post.author_department ? ` · ${post.author_department}` : ""}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {post.status === "confirmed" && post.room_id ? (
                    isJoined ? (
                      <button
                        type="button"
                        onClick={() => router.push(`/team/${post.room_id}`)}
                        className="rounded-lg bg-neutral-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-neutral-800"
                      >
                        팀플 서버 입장
                      </button>
                    ) : (
                      <span className="text-xs text-neutral-400">확정 완료</span>
                    )
                  ) : (
                    <>
                      {!isAuthor && (
                        <button
                          type="button"
                          disabled={isBusy || (!isJoined && isFull)}
                          onClick={() => handleToggleJoin(post)}
                          className="rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-50"
                        >
                          {isJoined ? "참가 취소" : "참가 신청"}
                        </button>
                      )}
                      {isAuthor && (
                        <button
                          type="button"
                          disabled={isBusy || !isFull}
                          onClick={() => handleConfirm(post)}
                          className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                        >
                          {isBusy ? "확정 중..." : "모집 확정"}
                        </button>
                      )}
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <RecruitModal
        open={modalOpen}
        authorId={currentUserId}
        onClose={() => setModalOpen(false)}
        onCreated={() => loadPosts()}
      />
    </section>
  );
}