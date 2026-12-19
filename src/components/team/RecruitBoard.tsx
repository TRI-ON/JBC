"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  confirmRecruitAndCreateRoom,
  deleteRecruitPost,
  fetchRecruitPostsWithMeta,
  joinRecruitPost,
  leaveRecruitPost,
} from "@/lib/team-room";
import type { RecruitPostWithMeta } from "@/types/team";
import {
  CHALK_BADGE,
  CHALK_BUTTON_FILL,
  CHALK_BUTTON_DASHED,
  CHALK_BUTTON_GOLD_OUTLINE,
  CHALK_BUTTON_PRIMARY,
  CHALK_BUTTON_SECONDARY,
  CHALK_CARD,
  CHALK_ERROR,
  CHALK_TAG_CLOSED,
  CHALK_TAG_OPEN,
  CHALK_TEXT,
  CHALK_TEXT_DIM,
} from "@/constants/classroom";
import {
  ChalkSparkle,
  ChalkUnderline,
} from "@/components/classroom/ChalkDecor";
import RecruitModal from "./RecruitModal";
import RecruitDeleteDialog from "./RecruitDeleteDialog";

/** 화면에 보여줄 한국어 상태 이름 (상태 값 자체는 그대로) */
const STATUS_LABEL: Record<string, string> = {
  open: "모집중",
  confirmed: "마감",
  closed: "마감",
};

interface RecruitBoardProps {
  currentUserId: string;
}

export default function RecruitBoard({ currentUserId }: RecruitBoardProps) {
  const router = useRouter();
  const supabase = createClient();

  const [posts, setPosts] = useState<RecruitPostWithMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyPostId, setBusyPostId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RecruitPostWithMeta | null>(null);
  const [deleting, setDeleting] = useState(false);
  const writeButtonRef = useRef<HTMLButtonElement | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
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

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteRecruitPost(supabase, deleteTarget.id, currentUserId);
      await loadPosts();
      setDeleteTarget(null);
    } catch {
      setDeleteError("삭제하지 못했어요. 다시 시도해 주세요.");
    } finally {
      setDeleting(false);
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
    <section className={CHALK_TEXT}>
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-dashed border-[#f4f1e6]/30 pb-3">
        <div>
          <div className="flex items-center gap-2.5">
            <div>
              <h2 className="chalk-hand chalk-title chalk-texture text-2xl font-bold lg:text-3xl 2xl:text-4xl">
                팀플 모집
              </h2>
              <ChalkUnderline className="chalk-texture -mt-0.5 h-3 w-full text-(--login-gold)" />
            </div>
          </div>
          <p
            className={`chalk-hand mt-1.5 flex items-center gap-1.5 text-sm lg:text-base ${CHALK_TEXT_DIM}`}
          >
            함께할 팀원을 찾아보세요!
            <ChalkSparkle className="h-5 w-7 text-(--login-gold)" />
          </p>
        </div>
        <button
          type="button"
          ref={writeButtonRef}
          onClick={() => setModalOpen(true)}
          className={`chalk-hand ${CHALK_BUTTON_GOLD_OUTLINE} px-5 py-2.5 text-sm lg:text-base`}
        >
          + 모집글 쓰기
        </button>
      </div>

      {error && <div className={`mt-3 ${CHALK_ERROR}`}>{error}</div>}

      {loading ? (
        <p className={`mt-4 text-sm lg:text-base ${CHALK_TEXT_DIM}`}>
          모집 공지를 불러오는 중...
        </p>
      ) : posts.length === 0 ? (
        <p className={`mt-4 text-sm lg:text-base ${CHALK_TEXT_DIM}`}>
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
                className={`${CHALK_CARD} flex flex-wrap items-center justify-between gap-3 p-3.5 lg:p-4`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="chalk-hand text-lg font-bold lg:text-xl">
                      {post.team_name}
                    </span>
                    <span className={CHALK_BADGE}>
                      {post.member_count}/{post.capacity}명
                    </span>
                    <span
                      className={
                        post.status === "open"
                          ? CHALK_TAG_OPEN
                          : CHALK_TAG_CLOSED
                      }
                    >
                      {STATUS_LABEL[post.status] ?? post.status}
                    </span>
                  </div>
                  <p className="chalk-info chalk-info-strong mt-1 text-sm lg:text-base">
                    {post.project_title}
                  </p>
                  {post.summary && (
                    <p className={`chalk-info mt-0.5 truncate text-xs lg:text-sm ${CHALK_TEXT_DIM}`}>
                      {post.summary}
                    </p>
                  )}
                  <p className={`chalk-info mt-0.5 text-xs lg:text-sm ${CHALK_TEXT_DIM}`}>
                    작성자: {post.author_nickname ?? "익명"}
                    {post.author_department ? ` · ${post.author_department}` : ""}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {isAuthor && post.status === "open" && (
                    <button
                      type="button"
                      aria-label="모집글 삭제"
                      onClick={() => {
                        setDeleteError(null);
                        setDeleteTarget(post);
                      }}
                      className={`${CHALK_BUTTON_DASHED} group relative flex h-9 w-9 shrink-0 items-center justify-center hover:border-[#ffb4a0]/70 hover:text-[#ffb4a0] focus-visible:border-[#ffb4a0]/70 focus-visible:text-[#ffb4a0] lg:h-10 lg:w-10`}
                    >
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        className="h-[18px] w-[18px]"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M3 6h18" />
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
                        <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                        <line x1="10" x2="10" y1="11" y2="17" />
                        <line x1="14" x2="14" y1="11" y2="17" />
                      </svg>
                      <span
                        aria-hidden
                        className="pointer-events-none absolute bottom-full left-1/2 mb-1 inline-flex h-7 -translate-x-1/2 items-center whitespace-nowrap rounded-lg bg-black/60 px-2.5 text-[13px] font-medium leading-none text-[#ffb4a0] opacity-0 backdrop-blur-sm transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100"
                      >
                        모집글 삭제
                      </span>
                    </button>
                  )}
                  <div className="flex w-28 items-center justify-center lg:w-36">
                  {post.status === "confirmed" && post.room_id ? (
                    isJoined ? (
                      <button
                        type="button"
                        onClick={() => router.push(`/team/${post.room_id}`)}
                        className={`${CHALK_BUTTON_PRIMARY} w-full px-4 py-2 text-xs lg:text-sm`}
                      >
                        팀플 방 입장
                      </button>
                    ) : (
                      <span
                        className={`flex w-full items-center justify-center rounded-lg px-4 py-2 text-xs ring-1 ring-inset ring-[#f4f1e6]/10 lg:text-sm ${CHALK_TEXT_DIM}`}
                      >
                        확정 완료
                      </span>
                    )
                  ) : (
                    <>
                      {!isAuthor && (
                        <button
                          type="button"
                          disabled={isBusy || (!isJoined && isFull)}
                          onClick={() => handleToggleJoin(post)}
                          className={`${CHALK_BUTTON_SECONDARY} w-full px-4 py-2 text-xs lg:text-sm`}
                        >
                          {isJoined ? "참가 취소" : "참가 신청"}
                        </button>
                      )}
                      {isAuthor && (
                        <button
                          type="button"
                          disabled={isBusy || !isFull}
                          onClick={() => handleConfirm(post)}
                          className={`${CHALK_BUTTON_FILL} w-full px-4 py-2 text-xs lg:text-sm`}
                        >
                          {isBusy ? "확정 중..." : "모집 확정"}
                        </button>
                      )}
                    </>
                  )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <RecruitDeleteDialog
        open={deleteTarget !== null}
        label={deleteTarget ? `${deleteTarget.team_name} · ${deleteTarget.project_title}` : ""}
        busy={deleting}
        error={deleteError}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        returnFocusFallbackRef={writeButtonRef}
      />

      <RecruitModal
        open={modalOpen}
        authorId={currentUserId}
        onClose={() => setModalOpen(false)}
        onCreated={() => loadPosts()}
      />
    </section>
  );
}
