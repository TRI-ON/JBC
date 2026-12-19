/**
 * 광장 Presence 연결 관리 (React 의존 없음). usePlazaPresence 훅이 감싸서 쓴다.
 * 시계·타이머·난수·채널 생성을 주입받으므로 테스트에서 가짜 Realtime 서버로 돌릴 수 있다.
 *
 * 흐름: 구독 → 첫 sync(또는 1.5초 fallback)에서 입장 결정 → track → 매 sync마다 resolvePlaza로 판정.
 * 모든 track은 PresenceBudget(31초 5회)을 거치고, 예산이 없으면 최신 값 하나로 합쳐 나중에 보낸다.
 */
import type { Seat } from "@/constants/seats";
import type { PlazaStatus, PlazaUser } from "@/types/plaza";
import {
  PLAZA_CAPACITY,
  PresenceBudget,
  flattenPresenceState,
  isBenchSeat,
  pickRandomFreeSeat,
  resolvePlaza,
  seatForLoser,
  parsePlazaUser,
  type PlazaResolution,
} from "./presence";

export type PlazaConnection =
  | "connecting"
  | "ready"
  | "reconnecting" // 잠깐 끊겨서 자동 재접속 중 (자리·상태 유지)
  | "full"
  | "replaced"
  | "error";
export type PlazaNoticeKind = "BENCH_TAKEN";
export interface PlazaNotice {
  kind: PlazaNoticeKind;
  /** 같은 알림이 다시 와도 화면이 새로 띄우도록 매번 바뀌는 값 */
  id: number;
}

export type PlazaActionErrorCode =
  | "NOT_READY"
  | "SEAT_TAKEN"
  | "NO_BENCH"
  | "TOO_FAST"
  | "NO_TARGET"
  | "EMPTY"
  | "CHAT_CONNECTING";
export class PlazaActionError extends Error {
  constructor(public readonly code: PlazaActionErrorCode) {
    super(code);
    this.name = "PlazaActionError";
  }
}

export interface PlazaSelf {
  userId: string;
  nickname: string;
  department: string | null;
}

export interface PlazaPresenceSnapshot {
  connection: PlazaConnection;
  users: PlazaUser[];
  count: number;
  capacity: number;
  notice: PlazaNotice | null;
}

/** 광장 채널에서 주고받는 Broadcast 이벤트 (채널을 열 때 한 번에 등록) */
export const PLAZA_BROADCAST_EVENTS = ["cheer", "chat_ping"] as const;
export type PlazaBroadcastEvent = (typeof PLAZA_BROADCAST_EVENTS)[number];

/** Supabase RealtimeChannel 중 여기서 쓰는 부분 */
export interface PresenceChannel {
  on(
    type: "presence",
    filter: { event: "sync" },
    callback: () => void,
  ): PresenceChannel;
  on(
    type: "broadcast",
    filter: { event: string },
    callback: (message: { payload?: unknown }) => void,
  ): PresenceChannel;
  send(message: {
    type: "broadcast";
    event: string;
    payload: Record<string, unknown>;
  }): Promise<unknown>;
  subscribe(callback: (status: string, err?: Error) => void): PresenceChannel;
  presenceState(): Record<string, ReadonlyArray<unknown>>;
  track(payload: Record<string, unknown>): Promise<unknown>;
}

export interface PresenceDeps {
  /** key = tabId 로 Presence 채널 생성 */
  createChannel(topic: string, presenceKey: string): PresenceChannel;
  /** 채널 닫기 (= 즉시 퇴장). 비동기 정리를 지원하면 완료를 기다린 뒤 재오픈 */
  removeChannel(channel: PresenceChannel): Promise<unknown> | void;
  now(): number;
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
  random(): number;
  newTabId(): string;
  /**
   * 새로고침해도 같은 자리·상태로 돌아오도록 이 탭의 마지막 자리를 저장 (브라우저에서는 sessionStorage).
   * 새로고침하면 옛 탭이 바로 퇴장해서 Presence만으로는 이어받을 자리가 없음
   */
  seatStore?: { load(): string | null; save(value: string): void };
}

/** 저장해 둔 자리는 이 시간 안에 돌아왔을 때만 씀 */
export const SAVED_SEAT_TTL_MS = 10 * 60_000;

/** 빈 광장은 sync가 안 올 수 있어 구독 후 이 시간이 지나면 그냥 입장 */
export const ENTRY_FALLBACK_MS = 1_500;
/** 정원이 찼을 때 다시 확인하는 간격 (랜덤) */
export const FULL_RETRY_MIN_MS = 5_000;
export const FULL_RETRY_MAX_MS = 8_000;
/** 자리 충돌에서 진 뒤 옮기기 전 대기 (랜덤). 즉시 옮기면 낡은 목록 때문에 연쇄 충돌이 남 */
export const RELOCATE_MIN_MS = 80;
export const RELOCATE_MAX_MS = 400;
/** 사용자 버튼은 남은 예산이 이 값 이하면 거절 (충돌 정리용으로 남겨 둠) */
export const USER_ACTION_RESERVE = 2;
/**
 * 끊겼을 때 자동 재접속: 시도마다 기다리는 시간(+ 0~500ms 랜덤). 이 횟수를 넘으면 오류 화면.
 * 한도 초과로 닫힌 경우는 다시 붙으면 반복될 수 있어 재시도하지 않음
 */
export const RECONNECT_DELAYS_MS = [1_000, 2_000, 3_000, 3_000] as const;
const RECONNECT_JITTER_MS = 500;
/** 이 시간 동안 끊기지 않고 붙어 있으면 재접속 횟수를 다시 0으로 */
export const RECONNECT_STABLE_MS = 30_000;
/** 입장/재접속 track을 보낸 뒤 이 시간 안에 내 탭이 목록에 안 보이면 끊긴 것으로 보고 재접속 */
export const TRACK_WATCHDOG_MS = 10_000;

type Phase =
  | "idle"
  | "subscribing" // 구독 중, 아직 입장 결정 전
  | "waiting" // 정원이 차서 구독만 유지하며 대기
  | "entered" // track 보냄 (내 탭이 목록에 보이면 ready)
  | "resuming" // 재접속 중: 구독되면 같은 탭 ID·자리·상태로 다시 track
  | "closed"; // replaced / error / stop

export class PlazaPresenceController {
  private readonly capacity: number;
  private phase: Phase = "idle";
  private snapshot: PlazaPresenceSnapshot;
  private noticeSeq = 0;

  private channel: PresenceChannel | null = null;
  private tabId = "";
  private joinedAt = 0;
  private budget = new PresenceBudget();
  /** 내가 보내려는 최신 값 (보냈거나 예산 때문에 대기 중) */
  private mine: PlazaUser | null = null;
  /** 예산이 없어 대기 중인 전송이 있는지 */
  private sendTimer: unknown = null;
  private entryTimer: unknown = null;
  private relocateTimer: unknown = null;
  private reconnectTimer: unknown = null;
  private stableTimer: unknown = null;
  private watchdogTimer: unknown = null;
  private reconnectAttempts = 0;
  /** 네트워크 문제로 오류가 났는지 (true면 화면 복귀·online 때 자동으로 다시 시도) */
  private recoverable = false;
  /** 연결마다 증가: 닫힌 채널의 늦은 콜백 무시용 */
  private generation = 0;
  private closingPromise: Promise<void> = Promise.resolve();
  private pendingOpen: { resume: boolean; gen: number } | null = null;
  private broadcastHandlers = new Map<string, Set<(payload: unknown) => void>>();

  constructor(
    private readonly serverId: string,
    private readonly self: PlazaSelf,
    private readonly deps: PresenceDeps,
    private readonly onChange: (snapshot: PlazaPresenceSnapshot) => void,
    capacity: number = PLAZA_CAPACITY,
  ) {
    this.capacity = capacity;
    this.snapshot = {
      connection: "connecting",
      users: [],
      count: 0,
      capacity,
      notice: null,
    };
  }

  getSnapshot(): PlazaPresenceSnapshot {
    return this.snapshot;
  }

  /** 접속 시작 (replaced / error 후 "다시 접속"에도 사용) */
  start(): void {
    void this.closeChannel();
    this.reconnectAttempts = 0;
    this.recoverable = false;
    this.update({ connection: "connecting" });
    this.open(false);
  }

  /** 네트워크가 돌아왔거나 화면으로 돌아왔을 때: 끊김으로 오류가 난 상태면 다시 접속 */
  resume(): void {
    if (this.phase === "closed" && this.recoverable) this.start();
  }

  /** 접속 종료 (화면을 떠날 때) */
  stop(): void {
    void this.closeChannel();
    this.phase = "closed";
    this.recoverable = false;
  }

  dismissNotice(): void {
    if (this.snapshot.notice) this.update({ notice: null });
  }

  /** 광장 채널 Broadcast 수신 등록. 반환값을 호출하면 해제 */
  onBroadcast(event: PlazaBroadcastEvent, handler: (payload: unknown) => void): () => void {
    let set = this.broadcastHandlers.get(event);
    if (!set) {
      set = new Set();
      this.broadcastHandlers.set(event, set);
    }
    set.add(handler);
    return () => {
      set.delete(handler);
    };
  }

  /** 광장 채널로 Broadcast 전송 (나에게는 오지 않음). 입장 전이면 NOT_READY */
  broadcast(event: PlazaBroadcastEvent, payload: Record<string, unknown>): void {
    if (this.snapshot.connection !== "ready" || !this.channel) {
      throw new PlazaActionError("NOT_READY");
    }
    void this.channel.send({ type: "broadcast", event, payload }).catch(() => {
      // 전송 실패는 채널 상태 콜백에서 드러나므로 여기선 무시
    });
  }

  /** 벤치에 앉기. 이미 찬 벤치면 SEAT_TAKEN. 동시 클릭은 충돌 규칙으로 정리되고 진 쪽엔 BENCH_TAKEN 알림 */
  claimBench(seatId: Seat["id"]): void {
    const mine = this.requireReady();
    if (!isBenchSeat(seatId)) throw new PlazaActionError("NO_BENCH");
    if (mine.seatId === seatId) return;
    if (this.snapshot.users.some((u) => u.seatId === seatId && u.userId !== this.self.userId)) {
      throw new PlazaActionError("SEAT_TAKEN");
    }
    this.requireBudget();
    this.setMine({ ...mine, seatId, seatedAt: this.deps.now() });
  }

  /** 벤치에서 일어나 빈 운동장 자리로 */
  standUp(): void {
    const mine = this.requireReady();
    if (!isBenchSeat(mine.seatId)) throw new PlazaActionError("NO_BENCH");
    const seatId = pickRandomFreeSeat(this.snapshot.users, this.self.userId, () => this.deps.random());
    if (!seatId) throw new PlazaActionError("SEAT_TAKEN");
    this.requireBudget();
    this.setMine({ ...mine, seatId, seatedAt: this.deps.now() });
  }

  setStatus(status: PlazaStatus | null): void {
    const mine = this.requireReady();
    if (mine.status === status) return;
    this.requireBudget();
    this.setMine({ ...mine, status });
  }

  // ───────────── 내부 ─────────────

  private update(patch: Partial<PlazaPresenceSnapshot>) {
    this.snapshot = { ...this.snapshot, ...patch };
    this.onChange(this.snapshot);
  }

  private requireReady(): PlazaUser {
    if (this.snapshot.connection !== "ready" || !this.mine) {
      throw new PlazaActionError("NOT_READY");
    }
    return this.mine;
  }

  private requireBudget() {
    if (this.budget.remaining(this.deps.now()) <= USER_ACTION_RESERVE) {
      throw new PlazaActionError("TOO_FAST");
    }
  }

  private randomBetween(min: number, max: number) {
    return min + this.deps.random() * (max - min);
  }

  private clear(handle: unknown) {
    if (handle !== null) this.deps.clearTimeout(handle);
  }

  /**
   * 채널 열기. resume이면 같은 탭 ID·접속 시각·자리·상태로 다시 들어감 (정원 순번·자리 유지).
   * 예산은 재접속해도 이어서 씀 (Supabase 한도가 연결 단위라 채널을 새로 열어도 초기화되지 않을 수 있음)
   */
  private open(resume: boolean) {
    const gen = ++this.generation;
    if (resume && this.mine) {
      this.phase = "resuming";
    } else {
      this.phase = "subscribing";
      this.tabId = this.deps.newTabId();
      this.joinedAt = this.deps.now();
      this.mine = null;
    }

    const ticket = { resume, gen };
    this.pendingOpen = ticket;

    void this.closingPromise.then(() => {
      if (gen !== this.generation || this.pendingOpen !== ticket) return;
      this.pendingOpen = null;
      this.openChannelNow(gen);
    });
  }

  private openChannelNow(gen: number) {
    const channel = this.deps.createChannel(`server:${this.serverId}`, this.tabId);
    this.channel = channel;
    channel.on("presence", { event: "sync" }, () => {
      if (gen === this.generation) this.onSync();
    });
    for (const event of PLAZA_BROADCAST_EVENTS) {
      channel.on("broadcast", { event }, (message) => {
        if (gen !== this.generation) return;
        for (const handler of this.broadcastHandlers.get(event) ?? []) handler(message.payload);
      });
    }
    channel.subscribe((status, err) => {
      if (gen !== this.generation) return;
      if (status === "SUBSCRIBED") {
        this.armStableTimer();
        if (this.phase === "resuming" || (this.phase === "entered" && this.mine)) {
          // 재접속: 서버의 내 Presence는 사라졌을 수 있으니 같은 값으로 다시 보냄
          this.phase = "entered";
          this.flush();
          return;
        }
        if (this.phase === "subscribing" && this.entryTimer === null) {
          this.entryTimer = this.deps.setTimeout(() => {
            this.entryTimer = null;
            if (gen === this.generation && this.phase === "subscribing") this.tryEnter();
          }, ENTRY_FALLBACK_MS);
        }
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
        // 직접 닫은 경우는 generation이 바뀌어 여기 오지 않음
        this.handleDisconnect(err);
      }
    });
  }

  /**
   * 끊김 처리. 채널을 지우고(라이브러리 재접속과 겹치지 않게) 직접 새 채널로 다시 붙는다.
   * 입장한 뒤였다면 같은 탭 ID·자리·상태를 유지. 횟수를 넘기거나 한도 초과로 닫혔으면 오류.
   */
  private handleDisconnect(err?: Error) {
    const rateLimited = /rate.?limit/i.test(err?.message ?? "");
    const canResume = (this.phase === "entered" || this.phase === "resuming") && this.mine !== null;
    void this.closeChannel({ keepIdentity: canResume });

    if (rateLimited || this.reconnectAttempts >= RECONNECT_DELAYS_MS.length) {
      this.phase = "closed";
      this.mine = null;
      this.recoverable = !rateLimited;
      this.update({ connection: "error" });
      return;
    }

    const delay = RECONNECT_DELAYS_MS[this.reconnectAttempts] + this.deps.random() * RECONNECT_JITTER_MS;
    this.reconnectAttempts++;
    this.phase = canResume ? "resuming" : "idle";
    this.update({ connection: "reconnecting" });
    const gen = this.generation;
    this.reconnectTimer = this.deps.setTimeout(() => {
      this.reconnectTimer = null;
      if (gen === this.generation) this.open(canResume);
    }, delay);
  }

  /** 한동안 끊기지 않으면 재접속 횟수 초기화 (끊김이 반복되면 결국 오류로 멈추게) */
  private armStableTimer() {
    this.clear(this.stableTimer);
    const gen = this.generation;
    this.stableTimer = this.deps.setTimeout(() => {
      this.stableTimer = null;
      if (gen === this.generation) this.reconnectAttempts = 0;
    }, RECONNECT_STABLE_MS);
  }

  /** 입장/재접속 track이 목록에 반영되지 않으면(전송 유실) 끊김으로 처리 */
  private armWatchdog() {
    if (this.watchdogTimer !== null) return;
    const gen = this.generation;
    this.watchdogTimer = this.deps.setTimeout(() => {
      this.watchdogTimer = null;
      if (gen !== this.generation || this.phase !== "entered") return;
      if (this.snapshot.connection === "ready") return;
      this.handleDisconnect(new Error("presence track timeout"));
    }, TRACK_WATCHDOG_MS);
  }

  private closeChannel({ keepIdentity = false }: { keepIdentity?: boolean } = {}): Promise<void> {
    this.generation++;
    this.pendingOpen = null;
    for (const t of [
      this.sendTimer,
      this.entryTimer,
      this.relocateTimer,
      this.reconnectTimer,
      this.stableTimer,
      this.watchdogTimer,
    ]) {
      this.clear(t);
    }
    this.sendTimer = this.entryTimer = this.relocateTimer = this.reconnectTimer = null;
    this.stableTimer = this.watchdogTimer = null;

    const ch = this.channel;
    this.channel = null;
    if (!keepIdentity) this.mine = null;

    if (!ch) return this.closingPromise;

    const next = this.closingPromise
      .catch(() => {})
      .then(async () => {
        try {
          await this.deps.removeChannel(ch);
        } catch {
          // 정리 실패는 재오픈을 막지 않음
        }
      });

    this.closingPromise = next;
    return next;
  }

  private currentList(): PlazaUser[] {
    return this.channel ? flattenPresenceState(this.channel.presenceState()) : [];
  }

  /** 입장 결정: 정원이 찼으면 대기, 아니면 자리를 골라 track */
  private tryEnter() {
    this.clear(this.entryTimer);
    this.entryTimer = null;
    const list = this.currentList();
    const full = resolvePlaza(list, this.capacity);
    // 내 다른 탭이 이미 정원 안이면 이 탭이 그 자리를 대체 (중복 접속은 새 연결 유지)
    const prev = this.newestOwnTab(list);
    const ownShown = full.users.find((u) => u.userId === this.self.userId);
    const alreadyAdmitted = ownShown !== undefined;
    // 정원·빈자리는 내 계정을 뺀 목록으로 판단
    const others = resolvePlaza(
      list.filter((u) => u.userId !== this.self.userId),
      this.capacity,
    );
    const hasRoom = alreadyAdmitted || others.admittedCount < this.capacity;
    // 옛 탭 자리가 충돌 없이 보이고 있으면 자리·앉은 시각을 그대로 이어받음
    const inherit =
      prev !== null &&
      ownShown !== undefined &&
      ownShown.tabId === prev.tabId &&
      ownShown.seatId === prev.seatId;
    // 옛 탭이 없으면(새로고침) 저장해 둔 자리가 비어 있을 때 그 자리로
    const saved = hasRoom && !inherit && !prev ? this.loadSavedSeat(others.users) : null;
    const seatId = !hasRoom
      ? null
      : inherit
        ? prev.seatId
        : saved
          ? saved.seatId
          : pickRandomFreeSeat(others.users, this.self.userId, () => this.deps.random());

    if (!seatId) {
      this.phase = "waiting";
      this.update({ connection: "full" });
      this.scheduleRetryEntry();
      return;
    }

    // 내 다른 탭이 정원 안이면 접속 순번을 이어받음: 옛 탭 + 1ms
    // (옛 탭이 닫혀도 순번이 뒤로 밀리지 않고, "가장 새 탭" 판정에서는 새 탭이 이김)
    if (alreadyAdmitted && prev) this.joinedAt = prev.joinedAt + 1;

    this.phase = "entered";
    this.setMine({
      userId: this.self.userId,
      nickname: this.self.nickname,
      department: this.self.department,
      seatId,
      status: prev ? prev.status : saved ? saved.status : null,
      joinedAt: this.joinedAt,
      seatedAt: inherit ? prev.seatedAt : saved ? saved.seatedAt : this.deps.now(),
      tabId: this.tabId,
    });
    if (this.snapshot.connection !== "connecting") this.update({ connection: "connecting" });
  }

  /** 다른 탭에서 이미 접속 중이면 그 자리·상태를 이어받음 (새 연결 유지 정책) */
  private newestOwnTab(list: PlazaUser[]): PlazaUser | null {
    let best: PlazaUser | null = null;
    for (const u of list) {
      if (u.userId !== this.self.userId || u.tabId === this.tabId) continue;
      if (!best || u.joinedAt > best.joinedAt || (u.joinedAt === best.joinedAt && u.tabId > best.tabId)) {
        best = u;
      }
    }
    return best;
  }

  private scheduleRetryEntry() {
    this.clear(this.reconnectTimer);
    const gen = this.generation;
    this.reconnectTimer = this.deps.setTimeout(() => {
      this.reconnectTimer = null;
      if (gen === this.generation && this.phase === "waiting") this.tryEnter();
    }, this.randomBetween(FULL_RETRY_MIN_MS, FULL_RETRY_MAX_MS));
  }

  private onSync() {
    if (this.phase === "subscribing") {
      this.tryEnter();
      // 입장했으면 아래 판정도 이어서 (내 탭은 아직 목록에 없을 수 있음)
    }
    const list = this.currentList();
    const res = resolvePlaza(list, this.capacity);
    this.update({ users: res.users, count: res.admittedCount });
    if (this.phase !== "entered") return;

    const reflected = list.find((u) => u.tabId === this.tabId);
    if (!reflected) return;

    if (res.replacedTabIds.includes(this.tabId)) {
      void this.closeChannel();
      this.phase = "closed";
      this.recoverable = false;
      this.update({ connection: "replaced" });
      return;
    }
    if (res.overCapacityUserIds.includes(this.self.userId)) {
      // 채널을 닫아 즉시 퇴장하고, 잠시 뒤 새 연결로 다시 시도 (새 joinedAt → 뒤 순번)
      void this.closeChannel();
      this.phase = "waiting";
      this.update({ connection: "full" });
      const gen = this.generation;
      this.reconnectTimer = this.deps.setTimeout(() => {
        this.reconnectTimer = null;
        if (gen === this.generation && this.phase === "waiting") this.open(false);
      }, this.randomBetween(FULL_RETRY_MIN_MS, FULL_RETRY_MAX_MS));
      return;
    }
    if (this.snapshot.connection !== "ready") {
      this.clear(this.watchdogTimer);
      this.watchdogTimer = null;
      this.update({ connection: "ready" });
    }

    if (this.isLoser(res, reflected) && this.relocateTimer === null) {
      const gen = this.generation;
      this.relocateTimer = this.deps.setTimeout(() => {
        this.relocateTimer = null;
        if (gen === this.generation) this.relocate();
      }, this.randomBetween(RELOCATE_MIN_MS, RELOCATE_MAX_MS));
    }
  }

  /** 자리 충돌에서 졌는지. 내 최신 track이 목록에 반영된 뒤에만 판단 (낡은 값으로 옮기지 않게) */
  private isLoser(res: PlazaResolution, reflected: PlazaUser): boolean {
    const mine = this.mine;
    if (!mine || this.sendTimer !== null) return false;
    if (reflected.seatId !== mine.seatId || reflected.seatedAt !== mine.seatedAt) return false;
    return res.seatLoserUserIds.includes(this.self.userId);
  }

  private relocate() {
    if (this.phase !== "entered" || !this.mine) return;
    const list = this.currentList();
    const reflected = list.find((u) => u.tabId === this.tabId);
    if (!reflected) return;
    const res = resolvePlaza(list, this.capacity);
    if (!this.isLoser(res, reflected)) return;
    const seatId = seatForLoser(res, this.self.userId);
    if (!seatId) return;
    const lostBench = isBenchSeat(this.mine.seatId);
    this.setMine({ ...this.mine, seatId, seatedAt: this.deps.now() });
    if (lostBench) this.update({ notice: { kind: "BENCH_TAKEN", id: ++this.noticeSeq } });
  }

  /** 최신 값을 정하고 예산 안에서 track (없으면 합쳐서 나중에) */
  private setMine(next: PlazaUser) {
    this.mine = next;
    this.saveSeat(next);
    this.flush();
  }

  private saveSeat(user: PlazaUser) {
    try {
      this.deps.seatStore?.save(JSON.stringify({ user, savedAt: this.deps.now() }));
    } catch {
      // 저장 공간을 못 쓰는 환경(사생활 보호 모드 등)이면 그냥 넘어감
    }
  }

  /** 저장된 자리: 같은 계정이고, 오래되지 않았고, 지금 아무도 없는 자리일 때만 */
  private loadSavedSeat(others: PlazaUser[]): PlazaUser | null {
    let raw: string | null = null;
    try {
      raw = this.deps.seatStore?.load() ?? null;
    } catch {
      return null;
    }
    if (!raw) return null;
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return null;
    }
    if (typeof parsed !== "object" || parsed === null) return null;
    const { user, savedAt } = parsed as { user?: unknown; savedAt?: unknown };
    const saved = parsePlazaUser(user);
    if (
      !saved ||
      saved.userId !== this.self.userId ||
      typeof savedAt !== "number" ||
      this.deps.now() - savedAt > SAVED_SEAT_TTL_MS ||
      others.some((u) => u.seatId === saved.seatId)
    ) {
      return null;
    }
    return saved;
  }

  private flush() {
    if (!this.channel || !this.mine || this.sendTimer !== null) return;
    const now = this.deps.now();
    if (this.budget.consume(now)) {
      void this.channel.track({ ...this.mine }).catch(() => {
        // 전송 실패는 아래 watchdog(입장 전) 또는 채널 상태 콜백에서 처리
      });
      if (this.snapshot.connection !== "ready") this.armWatchdog();
      return;
    }
    const gen = this.generation;
    this.sendTimer = this.deps.setTimeout(() => {
      this.sendTimer = null;
      if (gen === this.generation) this.flush();
    }, this.budget.msUntilSlot(now));
  }
}