/**
 * 모닥불 채팅 송수신.
 * - 내용: `campfire:{serverId}` 채널의 Broadcast `chat`. 벤치에 앉아 있을 때만 이 채널에 붙는다.
 *   (운동장 사람 브라우저에는 내용이 아예 가지 않음)
 * - 신호: 광장 채널(`server:{serverId}`)의 Broadcast `chat_ping` { userId }.
 *   운동장 사람은 이걸로 "누가 말하는 중"(text: null)만 받는다.
 * - 내가 보낸 채팅은 Broadcast가 나에게 돌아오지 않으므로(self: false) 보내는 순간 바로 목록에 넣는다.
 * 화면(입력창·말풍선)은 PlazaScene 쪽에서 chats / sendChat / chatShown으로 연결한다.
 */
import { CHAT_MAX_LENGTH, CHAT_SEND_INTERVAL_MS } from "@/constants/plaza";
import type { PlazaUser } from "@/types/plaza";
import { isBenchSeat } from "./presence";
import {
  PlazaActionError,
  type PlazaBroadcastEvent,
  type PlazaPresenceSnapshot,
} from "./presenceController";

// 50자·2초는 화면(입력창)과 같이 쓰므로 constants/plaza.ts에 둠
export { CHAT_MAX_LENGTH, CHAT_SEND_INTERVAL_MS };
/** 받는 쪽: 같은 사람의 채팅은 이 간격보다 촘촘하면 버림 (전송 지연 여유를 두고 보내는 쪽보다 짧게) */
export const CHAT_RECEIVE_INTERVAL_MS = 1_500;
/** 아직 화면에 표시되지 않은 채팅을 최대 몇 개까지 쌓을지 (넘치면 새로 온 것은 버림) */
export const MAX_PENDING_CHATS = 30;
/** 모닥불 채널이 끊기면 다시 붙기 전 대기 */
export const CAMPFIRE_RETRY_MS = 2_000;
/** 모닥불 채널 재시도 최대 횟수 (붙으면 초기화) */
export const CAMPFIRE_MAX_RETRIES = 5;

export interface PlazaChat {
  /** 화면 표시·제거용 (받는 쪽에서 붙임) */
  id: string;
  /** 말풍선을 띄울 캐릭터 */
  userId: string;
  /** 벤치에 앉은 사람은 내용, 운동장 사람은 null ("💬 …"만 표시) */
  text: string | null;
}

/** Supabase RealtimeChannel 중 모닥불 채널에서 쓰는 부분 */
export interface CampfireChannel {
  on(
    type: "broadcast",
    filter: { event: string },
    callback: (message: { payload?: unknown }) => void,
  ): CampfireChannel;
  subscribe(callback: (status: string, err?: Error) => void): CampfireChannel;
  send(message: {
    type: "broadcast";
    event: string;
    payload: Record<string, unknown>;
  }): Promise<unknown>;
}

export interface ChatDeps {
  createChannel(topic: string): CampfireChannel;
  removeChannel(channel: CampfireChannel): void;
  now(): number;
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
  newId(): string;
}

/** 광장 채널 중 채팅에 필요한 부분 (PlazaPresenceController가 구현) */
export interface PlazaChatHub {
  getSnapshot(): PlazaPresenceSnapshot;
  onBroadcast(event: PlazaBroadcastEvent, handler: (payload: unknown) => void): () => void;
  broadcast(event: PlazaBroadcastEvent, payload: Record<string, unknown>): void;
}

/** 공백 정리 후 길이 제한. 빈 문자열이면 null */
export function normalizeChatText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = Array.from(value.replace(/\s+/g, " ").trim()).slice(0, CHAT_MAX_LENGTH).join("");
  return text === "" ? null : text;
}

/** 받은 chat payload 검증. 모양이 틀리면 null */
export function parseChatPayload(value: unknown): { userId: string; text: string } | null {
  if (typeof value !== "object" || value === null) return null;
  const v = value as Record<string, unknown>;
  if (typeof v.userId !== "string" || v.userId === "") return null;
  const text = normalizeChatText(v.text);
  return text === null ? null : { userId: v.userId, text };
}

/** 받은 chat_ping payload 검증 */
export function parseChatPing(value: unknown): { userId: string } | null {
  if (typeof value !== "object" || value === null) return null;
  const v = value as Record<string, unknown>;
  return typeof v.userId === "string" && v.userId !== "" ? { userId: v.userId } : null;
}

export class PlazaChatController {
  private chats: PlazaChat[] = [];
  private channel: CampfireChannel | null = null;
  private joined = false;
  /** 연결마다 증가: 닫힌 채널의 늦은 콜백 무시용 */
  private generation = 0;
  private retryTimer: unknown = null;
  private retries = 0;
  private unsubscribePing: (() => void) | null = null;
  private lastSentAt: number | null = null;
  /** 보낸 사람별 마지막으로 받은 시각 */
  private lastFrom = new Map<string, number>();
  private running = false;

  constructor(
    private readonly serverId: string,
    private readonly userId: string,
    private readonly hub: PlazaChatHub,
    private readonly deps: ChatDeps,
    private readonly onChange: (chats: PlazaChat[]) => void,
    /** 모닥불 채널에 붙었는지(보낼 수 있는지)가 바뀔 때. 입력창 활성화용 */
    private readonly onReadyChange: (ready: boolean) => void = () => {},
  ) {}

  start(): void {
    this.running = true;
    this.unsubscribePing?.();
    this.unsubscribePing = this.hub.onBroadcast("chat_ping", (payload) => this.receivePing(payload));
    this.update(this.hub.getSnapshot());
  }

  stop(): void {
    this.running = false;
    this.lastFrom.clear();
    this.unsubscribePing?.();
    this.unsubscribePing = null;
    this.closeChannel();
  }

  /** 광장 상태가 바뀔 때마다 호출: 벤치에 앉아 있으면 모닥불 채널에 붙고, 아니면 뗌 */
  update(snapshot: PlazaPresenceSnapshot): void {
    if (!this.running) return;
    const seated = snapshot.connection === "ready" && this.isOnBench(snapshot.users, this.userId);
    if (seated && !this.channel && this.retryTimer === null) this.openChannel();
    if (!seated && (this.channel || this.retryTimer !== null)) {
      this.closeChannel();
      this.retries = 0;
    }
  }

  /** 벤치에 앉아 있고 모닥불 채널에 붙어 있어 보낼 수 있는지 */
  canSend(): boolean {
    return this.joined;
  }

  /**
   * 채팅 보내기. 실패 시 PlazaActionError
   * - NOT_READY: 광장 입장 전
   * - CHAT_CONNECTING: 벤치에 앉았지만 모닥불 채널에 아직 붙는 중
   * - NO_BENCH: 벤치에 앉아 있지 않음
   * - TOO_FAST: 2초 안에 다시 보냄
   * - EMPTY: 공백뿐
   */
  send(rawText: string): void {
    const snapshot = this.hub.getSnapshot();
    if (snapshot.connection !== "ready") throw new PlazaActionError("NOT_READY");
    if (!this.isOnBench(snapshot.users, this.userId)) throw new PlazaActionError("NO_BENCH");
    if (!this.channel || !this.joined) throw new PlazaActionError("CHAT_CONNECTING");
    const text = normalizeChatText(rawText);
    if (text === null) throw new PlazaActionError("EMPTY");
    const now = this.deps.now();
    if (this.lastSentAt !== null && now - this.lastSentAt < CHAT_SEND_INTERVAL_MS) {
      throw new PlazaActionError("TOO_FAST");
    }
    this.lastSentAt = now;
    void this.channel
      .send({ type: "broadcast", event: "chat", payload: { userId: this.userId, text } })
      .catch(() => {
        // 전송 실패는 채널 상태 콜백에서 드러나므로 여기선 무시
      });
    try {
      this.hub.broadcast("chat_ping", { userId: this.userId });
    } catch {
      // 신호는 못 보내도 벤치 사람들에게는 이미 갔으므로 무시
    }
    // 내 말풍선은 쌓인 개수와 상관없이 항상 넣음
    this.push({ id: this.deps.newId(), userId: this.userId, text }, true);
  }

  /** 화면 표시가 끝난 채팅 제거 (PlazaScene의 onChatShown) */
  shown(chatId: string): void {
    const next = this.chats.filter((c) => c.id !== chatId);
    if (next.length === this.chats.length) return;
    this.chats = next;
    this.onChange(this.chats);
  }

  private setJoined(joined: boolean) {
    if (this.joined === joined) return;
    this.joined = joined;
    this.onReadyChange(joined);
  }

  private isOnBench(users: PlazaUser[], userId: string): boolean {
    const u = users.find((x) => x.userId === userId);
    return u !== undefined && isBenchSeat(u.seatId);
  }

  private openChannel() {
    const gen = ++this.generation;
    const channel = this.deps.createChannel(`campfire:${this.serverId}`);
    this.channel = channel;
    this.setJoined(false);
    channel.on("broadcast", { event: "chat" }, (message) => {
      if (gen === this.generation) this.receiveChat(message.payload);
    });
    channel.subscribe((status) => {
      if (gen !== this.generation) return;
      if (status === "SUBSCRIBED") {
        this.retries = 0;
        this.setJoined(true);
        return;
      }
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
        this.closeChannel();
        if (!this.running || this.retries >= CAMPFIRE_MAX_RETRIES) return;
        this.retries++;
        this.retryTimer = this.deps.setTimeout(() => {
          this.retryTimer = null;
          this.update(this.hub.getSnapshot());
        }, CAMPFIRE_RETRY_MS);
      }
    });
  }

  private closeChannel() {
    this.generation++;
    if (this.retryTimer !== null) {
      this.deps.clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
    this.setJoined(false);
    if (this.channel) {
      const ch = this.channel;
      this.channel = null;
      this.deps.removeChannel(ch);
    }
  }

  /** 모닥불 채널로 온 내용 (벤치에 앉아 있을 때만 붙어 있음) */
  private receiveChat(raw: unknown) {
    const payload = parseChatPayload(raw);
    if (!payload || !this.acceptFrom(payload.userId)) return;
    this.push({ id: this.deps.newId(), userId: payload.userId, text: payload.text });
  }

  /** 광장 채널로 온 신호: 모닥불 채널에 붙어 있지 않을 때(운동장)만 "💬 …"로 씀 */
  private receivePing(raw: unknown) {
    // 모닥불 채널에 붙어 있으면 내용으로 이미 받음. 붙는 중(앉은 직후)에는 신호로라도 받음
    if (this.joined) return;
    const payload = parseChatPing(raw);
    if (!payload || !this.acceptFrom(payload.userId)) return;
    this.push({ id: this.deps.newId(), userId: payload.userId, text: null });
  }

  /** 나 아님, 지금 벤치에 앉아 있음, 너무 촘촘하지 않음 */
  private acceptFrom(senderId: string): boolean {
    if (senderId === this.userId) return false;
    if (!this.isOnBench(this.hub.getSnapshot().users, senderId)) return false;
    const now = this.deps.now();
    for (const [id, t] of this.lastFrom) {
      if (now - t >= CHAT_RECEIVE_INTERVAL_MS) this.lastFrom.delete(id);
    }
    const last = this.lastFrom.get(senderId);
    if (last !== undefined && now - last < CHAT_RECEIVE_INTERVAL_MS) return false;
    this.lastFrom.set(senderId, now);
    return true;
  }

  private push(chat: PlazaChat, mine = false) {
    if (!mine && this.chats.length >= MAX_PENDING_CHATS) return;
    this.chats = [...this.chats, chat];
    this.onChange(this.chats);
  }
}
