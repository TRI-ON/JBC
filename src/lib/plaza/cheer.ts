/**
 * 응원(🍠) 송수신. 광장 채널(server:{serverId})의 Broadcast `cheer` 이벤트를 쓴다.
 * payload에 보낸 사람 userId는 넣지 않는다 (docs/schema.md 응원 정책).
 */
import { CHEER_COOLDOWN_MS } from "@/constants/plaza";
import type { PlazaCheer } from "@/types/plaza";
import {
  PlazaActionError,
  type PlazaBroadcastEvent,
  type PlazaPresenceSnapshot,
  type PlazaSelf,
} from "./presenceController";

/** 닉네임·학과 최대 길이 (로그인 화면 닉네임 입력 제한 20자 기준, 여유 있게) */
const MAX_NAME_LENGTH = 30;
/** 아직 화면에 표시되지 않은 응원을 최대 몇 개까지 쌓을지 (넘치면 새로 온 것은 버림) */
export const MAX_PENDING_CHEERS = 20;
/**
 * 받는 쪽 제한. 보내는 쪽 쿨다운(CHEER_COOLDOWN_MS)을 우회한 클라이언트가 연속으로 보내도
 * 토스트가 쏟아지지 않게 받는 쪽에서도 거른다.
 * - 같은 이름(학과+닉네임)에게서 온 응원은 25초에 1번만 표시
 *   (보내는 쪽 30초보다 5초 짧게: 전송 지연 차이로 정상 응원이 버려지지 않게)
 * - 전체는 10초에 15개까지만 표시 (시연 때 여러 명이 동시에 보내도 걸리지 않을 만큼)
 */
export const CHEER_SAME_SENDER_MS = CHEER_COOLDOWN_MS - 5_000;
export const CHEER_WINDOW_MS = 10_000;
export const CHEER_WINDOW_LIMIT = 15;

export interface CheerPayload {
  targetUserId: string;
  senderNickname: string;
  senderDepartment: string | null;
}

/** 받은 payload 검증. 모양이 틀리면 null */
export function parseCheerPayload(value: unknown): CheerPayload | null {
  if (typeof value !== "object" || value === null) return null;
  const v = value as Record<string, unknown>;
  if (
    typeof v.targetUserId !== "string" ||
    v.targetUserId === "" ||
    typeof v.senderNickname !== "string" ||
    v.senderNickname.trim() === "" ||
    !(v.senderDepartment === null || typeof v.senderDepartment === "string")
  ) {
    return null;
  }
  const department = v.senderDepartment?.trim().slice(0, MAX_NAME_LENGTH);
  return {
    targetUserId: v.targetUserId,
    senderNickname: v.senderNickname.trim().slice(0, MAX_NAME_LENGTH),
    senderDepartment: department ? department : null,
  };
}

/** 광장 채널 중 응원에 필요한 부분 (PlazaPresenceController가 구현) */
export interface PlazaBroadcastHub {
  getSnapshot(): PlazaPresenceSnapshot;
  onBroadcast(event: PlazaBroadcastEvent, handler: (payload: unknown) => void): () => void;
  broadcast(event: PlazaBroadcastEvent, payload: Record<string, unknown>): void;
}

export class PlazaCheerController {
  private cheers: PlazaCheer[] = [];
  private unsubscribe: (() => void) | null = null;
  /** 보낸 이름별 마지막 표시 시각 */
  private lastFromSender = new Map<string, number>();
  /** 최근 표시한 시각들 (CHEER_WINDOW_MS 안) */
  private recent: number[] = [];
  /** 받는 사람별 마지막 전송 시각 (보내는 쪽 쿨다운) */
  private lastSentTo = new Map<string, number>();

  constructor(
    private readonly self: PlazaSelf,
    private readonly hub: PlazaBroadcastHub,
    private readonly newId: () => string,
    private readonly onChange: (cheers: PlazaCheer[]) => void,
    private readonly now: () => number = () => Date.now(),
  ) {}

  start(): void {
    this.unsubscribe?.();
    this.unsubscribe = this.hub.onBroadcast("cheer", (payload) => this.receive(payload));
  }

  stop(): void {
    this.unsubscribe?.();
    this.unsubscribe = null;
  }

  /**
   * 광장에 있는 다른 사람에게 응원 보내기 (보낸 사람 화면 표시는 PlazaScene이 담당).
   * 같은 사람에게는 CHEER_COOLDOWN_MS에 1번 (화면 쿨다운과 같은 값, 직접 호출 연타 방지): TOO_FAST
   */
  send(targetUserId: string): void {
    const snapshot = this.hub.getSnapshot();
    if (snapshot.connection !== "ready") throw new PlazaActionError("NOT_READY");
    if (
      targetUserId === this.self.userId ||
      !snapshot.users.some((u) => u.userId === targetUserId)
    ) {
      throw new PlazaActionError("NO_TARGET");
    }
    const payload: CheerPayload = {
      targetUserId,
      senderNickname: this.self.nickname,
      senderDepartment: this.self.department,
    };
    const now = this.now();
    const last = this.lastSentTo.get(targetUserId);
    if (last !== undefined && now - last < CHEER_COOLDOWN_MS) {
      throw new PlazaActionError("TOO_FAST");
    }
    this.hub.broadcast("cheer", { ...payload });
    this.lastSentTo.set(targetUserId, now);
  }

  /** 화면 표시가 끝난 응원 제거 (PlazaScene의 onCheerShown) */
  shown(cheerId: string): void {
    const next = this.cheers.filter((c) => c.id !== cheerId);
    if (next.length === this.cheers.length) return;
    this.cheers = next;
    this.onChange(this.cheers);
  }

  private receive(raw: unknown) {
    const payload = parseCheerPayload(raw);
    // 나에게 온 것만 (그 외 접속자는 미표시)
    if (!payload || payload.targetUserId !== this.self.userId) return;
    if (this.cheers.length >= MAX_PENDING_CHEERS) return;
    if (!this.allow(payload)) return;
    this.cheers = [...this.cheers, { id: this.newId(), ...payload }];
    this.onChange(this.cheers);
  }

  private allow(payload: CheerPayload): boolean {
    const now = this.now();
    this.recent = this.recent.filter((t) => now - t < CHEER_WINDOW_MS);
    if (this.recent.length >= CHEER_WINDOW_LIMIT) return false;
    const sender = `${payload.senderDepartment ?? ""}\u0000${payload.senderNickname}`;
    const last = this.lastFromSender.get(sender);
    if (last !== undefined && now - last < CHEER_SAME_SENDER_MS) return false;
    for (const [key, t] of this.lastFromSender) {
      if (now - t >= CHEER_SAME_SENDER_MS) this.lastFromSender.delete(key);
    }
    this.lastFromSender.set(sender, now);
    this.recent.push(now);
    return true;
  }
}
