"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Seat } from "@/constants/seats";
import { createClient } from "@/lib/supabase/client";
import { PLAZA_CAPACITY } from "@/lib/plaza/presence";
import {
  PlazaActionError,
  PlazaPresenceController,
  type PlazaPresenceSnapshot,
  type PlazaSelf,
  type PresenceChannel,
  type PresenceDeps,
} from "@/lib/plaza/presenceController";
import type { PlazaStatus } from "@/types/plaza";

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

function createSupabaseDeps(): PresenceDeps {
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
    newTabId: () => crypto.randomUUID(),
  };
}

/**
 * 광장 접속자 목록(Presence) 동기화. self가 null이면(프로필 로딩 중) 접속하지 않음.
 * 행동 함수(claimBench / standUp / setStatus)는 실패 시 PlazaActionError를 던짐.
 */
export function usePlazaPresence(serverId: string, self: PlazaSelf | null) {
  const [snapshot, setSnapshot] = useState<PlazaPresenceSnapshot>(INITIAL);
  const controllerRef = useRef<PlazaPresenceController | null>(null);

  const userId = self?.userId;
  const nickname = self?.nickname;
  const department = self?.department ?? null;

  useEffect(() => {
    if (userId === undefined || nickname === undefined) return;
    const controller = new PlazaPresenceController(
      serverId,
      { userId, nickname, department },
      createSupabaseDeps(),
      setSnapshot,
    );
    controllerRef.current = controller;
    controller.start();
    return () => {
      controller.stop();
      if (controllerRef.current === controller) controllerRef.current = null;
    };
  }, [serverId, userId, nickname, department]);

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
  };
}
