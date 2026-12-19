"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Seat } from "@/constants/seats";
import { createClient } from "@/lib/supabase/client";
import { PlazaCheerController } from "@/lib/plaza/cheer";
import { PLAZA_CAPACITY } from "@/lib/plaza/presence";
import {
  PlazaActionError,
  PlazaPresenceController,
  type PlazaPresenceSnapshot,
  type PlazaSelf,
  type PresenceChannel,
  type PresenceDeps,
} from "@/lib/plaza/presenceController";
import type { PlazaCheer, PlazaStatus } from "@/types/plaza";

export {
  PlazaActionError,
  type PlazaActionErrorCode,
  type PlazaConnection,
  type PlazaNotice,
  type PlazaSelf,
} from "@/lib/plaza/presenceController";

const INITIAL: PlazaPresenceSnapshot = {
  connection: "connecting",
  users: [],
  count: 0,
  capacity: PLAZA_CAPACITY,
  notice: null,
};

const NO_CHEERS: PlazaCheer[] = [];

/**
 * 탭 ID·응원 ID. crypto.randomUUID는 https·localhost에서만 있어서
 * 폰에서 http://192.168.x.x 로 열 때를 위해 대체값을 씀
 */
function randomId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
}

/** 새로고침 후 같은 자리로 돌아오기 위한 저장소. 탭마다 따로라 탭 두 개가 서로 덮어쓰지 않음 */
function sessionSeatStore(serverId: string): PresenceDeps["seatStore"] {
  const key = `plaza:${serverId}:seat`;
  return {
    load: () => window.sessionStorage.getItem(key),
    save: (value) => window.sessionStorage.setItem(key, value),
  };
}

function createSupabaseDeps(serverId: string): PresenceDeps {
  const supabase = createClient();
  return {
    createChannel: (topic, presenceKey) =>
      supabase.channel(topic, {
        config: { presence: { key: presenceKey } },
      }) as unknown as PresenceChannel,
    removeChannel: (channel) => {
      void supabase.removeChannel(
        channel as unknown as Parameters<typeof supabase.removeChannel>[0],
      );
    },
    now: () => Date.now(),
    setTimeout: (fn, ms) => window.setTimeout(fn, ms),
    clearTimeout: (handle) => window.clearTimeout(handle as number),
    random: () => Math.random(),
    newTabId: randomId,
    seatStore: sessionSeatStore(serverId),
  };
}

/**
 * 광장 접속자 목록(Presence) 동기화. self가 null이면(프로필 로딩 중) 접속하지 않음.
 * 행동 함수(claimBench / standUp / setStatus)는 실패 시 PlazaActionError를 던짐.
 */
export function usePlazaPresence(serverId: string, self: PlazaSelf | null) {
  const [snapshot, setSnapshot] = useState<PlazaPresenceSnapshot>(INITIAL);
  const controllerRef = useRef<PlazaPresenceController | null>(null);
  const [cheers, setCheers] = useState<PlazaCheer[]>([]);
  const cheerRef = useRef<PlazaCheerController | null>(null);

  const userId = self?.userId;
  const nickname = self?.nickname;
  const department = self?.department ?? null;

  useEffect(() => {
    if (userId === undefined || nickname === undefined) return;
    const controller = new PlazaPresenceController(
      serverId,
      { userId, nickname, department },
      createSupabaseDeps(serverId),
      setSnapshot,
    );
    const cheer = new PlazaCheerController(
      { userId, nickname, department },
      controller,
      randomId,
      setCheers,
    );
    controllerRef.current = controller;
    cheerRef.current = cheer;
    cheer.start();
    controller.start();
    return () => {
      cheer.stop();
      controller.stop();
      // 계정·서버가 바뀌어 다시 접속할 때 이전 세션의 응원이 남지 않게
      setCheers([]);
      if (controllerRef.current === controller) controllerRef.current = null;
      if (cheerRef.current === cheer) cheerRef.current = null;
    };
  }, [serverId, userId, nickname, department]);

  // 끊김으로 오류가 난 뒤 네트워크가 돌아오거나 화면으로 돌아오면(폰 백그라운드 복귀 등) 다시 접속
  useEffect(() => {
    const wake = () => controllerRef.current?.resume();
    const onVisibility = () => {
      if (document.visibilityState === "visible") wake();
    };
    window.addEventListener("online", wake);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("online", wake);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const getController = () => {
    const c = controllerRef.current;
    if (!c) throw new PlazaActionError("NOT_READY");
    return c;
  };

  const claimBench = useCallback((seatId: Seat["id"]) => getController().claimBench(seatId), []);
  const standUp = useCallback(() => getController().standUp(), []);
  const setStatus = useCallback(
    (status: PlazaStatus | null) => getController().setStatus(status),
    [],
  );
  /** replaced / error 뒤 "여기서 다시 접속" */
  const reconnect = useCallback(() => controllerRef.current?.start(), []);
  const dismissNotice = useCallback(() => controllerRef.current?.dismissNotice(), []);
  /** 응원 보내기. 실패 시 PlazaActionError (NOT_READY / NO_TARGET / TOO_FAST) */
  const sendCheer = useCallback((targetUserId: string) => {
    const c = cheerRef.current;
    if (!c) throw new PlazaActionError("NOT_READY");
    c.send(targetUserId);
  }, []);
  /** 토스트 표시가 끝난 응원 제거 */
  const cheerShown = useCallback((cheerId: string) => cheerRef.current?.shown(cheerId), []);

  const visible = self ? snapshot : INITIAL;
  return {
    connection: visible.connection,
    users: visible.users,
    count: visible.count,
    capacity: visible.capacity,
    notice: visible.notice,
    claimBench,
    standUp,
    setStatus,
    reconnect,
    dismissNotice,
    /** 나에게 온 응원 (아직 표시 안 된 것) */
    cheers: self ? cheers : NO_CHEERS,
    sendCheer,
    cheerShown,
  };
}
