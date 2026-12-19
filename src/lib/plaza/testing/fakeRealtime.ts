/**
 * 테스트용 메모리 가짜 Realtime 서버 + 가짜 시계.
 * - 전파 지연 10~50ms, 같은 연결로 오가는 메시지는 보낸 순서대로 도착
 * - Presence: 30초에 5회를 넘기면 채널을 닫음 (Supabase ClientPresenceRateLimitReached 모사)
 * - Broadcast: 같은 채널의 다른 연결에만 전달 (self: false)
 * - FakeNet: 클라이언트별 네트워크 끊김·track 유실 모사
 */
import assert from "node:assert/strict";
import {
  PlazaPresenceController,
  type PlazaPresenceSnapshot,
  type PresenceChannel,
  type PresenceDeps,
} from "../presenceController";

// ───────────── 가짜 시계 ─────────────

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class FakeClock {
  t = 0;
  private seq = 0;
  private tasks = new Map<number, { at: number; seq: number; fn: () => void }>();

  setTimeout = (fn: () => void, ms: number): number => {
    const id = ++this.seq;
    this.tasks.set(id, { at: this.t + Math.max(0, ms), seq: id, fn });
    return id;
  };
  clearTimeout = (id: unknown) => {
    this.tasks.delete(id as number);
  };

  /** until(ms)까지 예약된 일을 시간 순서대로 실행 */
  async runUntil(until: number) {
    for (;;) {
      let next: { id: number; at: number; seq: number; fn: () => void } | null = null;
      for (const [id, task] of this.tasks) {
        if (task.at > until) continue;
        if (!next || task.at < next.at || (task.at === next.at && task.seq < next.seq)) {
          next = { id, ...task };
        }
      }
      if (!next) break;
      this.tasks.delete(next.id);
      this.t = next.at;
      next.fn();
      await Promise.resolve();
    }
    this.t = until;
  }

  async advance(ms: number) {
    await this.runUntil(this.t + ms);
  }
}

// ───────────── 가짜 Realtime 서버 ─────────────

type Meta = Record<string, unknown>;

export class FakeServer {
  readonly state = new Map<string, Meta>();
  readonly channels = new Set<FakeChannel>();
  rateLimitViolations = 0;

  constructor(
    readonly clock: FakeClock,
    readonly rng: () => number,
  ) {}

  latency() {
    return 10 + Math.floor(this.rng() * 41); // 10~50ms
  }

  broadcast(apply: (view: Map<string, Meta>) => void) {
    for (const ch of this.channels) ch.deliver(apply);
  }
}

/** 클라이언트 한 명의 네트워크 상태 (끊김 시나리오용) */
export interface FakeNet {
  /** true면 새 채널은 10초 뒤 TIMED_OUT, track은 서버에 안 닿음 */
  down: boolean;
  /** true면 track이 서버에 안 닿음 (전송 유실) */
  dropTracks: boolean;
  channels: Set<FakeChannel>;
}

export class FakeChannel implements PresenceChannel {
  readonly view = new Map<string, Meta>();
  private syncCb: (() => void) | null = null;
  private statusCb: ((status: string, err?: Error) => void) | null = null;
  private lastDeliverAt = 0;
  private lastSendAt = 0;
  private tracks: number[] = [];
  closed = false;
  joined = false;

  constructor(
    private readonly server: FakeServer,
    readonly key: string,
    private readonly net: FakeNet = { down: false, dropTracks: false, channels: new Set() },
  ) {
    net.channels.add(this);
  }

  /** 연결이 끊김: 서버에서 내 Presence가 빠지고 CHANNEL_ERROR */
  fail(message?: string) {
    if (this.closed || !this.joined) return;
    this.joined = false;
    this.server.channels.delete(this);
    if (this.server.state.delete(this.key)) {
      const key = this.key;
      this.server.broadcast((view) => view.delete(key));
    }
    this.statusCb?.("CHANNEL_ERROR", message ? new Error(message) : undefined);
  }

  private broadcastCbs = new Map<string, (message: { payload?: unknown }) => void>();

  on(type: "presence", filter: { event: "sync" }, cb: () => void): this;
  on(
    type: "broadcast",
    filter: { event: string },
    cb: (message: { payload?: unknown }) => void,
  ): this;
  on(
    type: "presence" | "broadcast",
    filter: { event: string },
    cb: (message: { payload?: unknown }) => void,
  ): this {
    if (type === "presence") this.syncCb = () => cb({});
    else this.broadcastCbs.set(filter.event, cb);
    return this;
  }

  /** 같은 연결로 가는 메시지는 보낸 순서대로 도착 */
  private schedule(run: () => void) {
    const clock = this.server.clock;
    const at = Math.max(clock.t + this.server.latency(), this.lastDeliverAt);
    this.lastDeliverAt = at;
    clock.setTimeout(() => {
      if (!this.closed) run();
    }, at - clock.t);
  }

  deliver(apply: (view: Map<string, Meta>) => void) {
    this.schedule(() => {
      apply(this.view);
      this.syncCb?.();
    });
  }

  deliverBroadcast(event: string, payload: Record<string, unknown>) {
    this.schedule(() => this.broadcastCbs.get(event)?.({ payload }));
  }

  /** Broadcast: 같은 채널의 다른 연결에만 전달 (Supabase 기본값 self: false) */
  async send(message: { type: "broadcast"; event: string; payload: Record<string, unknown> }) {
    if (this.closed || !this.joined || this.net.down) return "error";
    const now = this.server.clock.t;
    const at = Math.max(now + this.server.latency(), this.lastSendAt);
    this.lastSendAt = at;
    const payload = { ...message.payload };
    this.server.clock.setTimeout(() => {
      if (this.closed) return;
      for (const ch of this.server.channels) {
        if (ch !== this) ch.deliverBroadcast(message.event, payload);
      }
    }, at - now);
    return "ok";
  }

  subscribe(cb: (status: string, err?: Error) => void) {
    this.statusCb = cb;
    const clock = this.server.clock;
    // 네트워크가 내려가 있으면 다시 붙을 때까지 join이 대기하고, 10초 안에 안 붙으면 시간 초과
    const startedAt = clock.t;
    const waitForNet = () => {
      if (this.closed) return;
      if (!this.net.down) return join();
      if (clock.t - startedAt >= 10_000) return cb("TIMED_OUT");
      clock.setTimeout(waitForNet, 100);
    };
    const join = () => {
      const at = clock.t + this.server.latency();
      this.lastDeliverAt = at;
      clock.setTimeout(joined, at - clock.t);
    };
    const joined = () => {
      if (this.closed || this.net.down) return waitForNet();
      this.joined = true;
      this.server.channels.add(this);
      cb("SUBSCRIBED");
      // 첫 상태 스냅샷. 빈 광장이면 sync가 오지 않는 경우를 모사
      const snapshot = new Map(this.server.state);
      if (snapshot.size === 0) return;
      this.deliver((view) => {
        for (const [k, v] of snapshot) view.set(k, v);
      });
    };
    waitForNet();
    return this;
  }

  presenceState() {
    const out: Record<string, Meta[]> = {};
    for (const [k, v] of this.view) out[k] = [{ ...v, presence_ref: `ref-${k}` }];
    return out;
  }

  async track(payload: Meta) {
    if (this.closed) return "error";
    const now = this.server.clock.t;
    this.tracks = this.tracks.filter((t) => now - t < 30_000);
    this.tracks.push(now);
    if (this.tracks.length > 5) {
      // Supabase: ClientPresenceRateLimitReached → 채널 닫힘
      this.server.rateLimitViolations++;
      this.fail("ClientPresenceRateLimitReached");
      return "error";
    }
    if (this.net.down || this.net.dropTracks) return "timed out";
    const value = { ...payload };
    // 같은 연결에서 보낸 메시지는 보낸 순서대로 서버에 도착
    const at = Math.max(now + this.server.latency(), this.lastSendAt);
    this.lastSendAt = at;
    this.server.clock.setTimeout(() => {
      if (this.closed) return;
      this.server.state.set(this.key, value);
      this.server.broadcast((view) => view.set(this.key, value));
    }, at - now);
    return "ok";
  }

  leave() {
    if (this.closed) return;
    this.closed = true;
    this.net.channels.delete(this);
    this.server.channels.delete(this);
    if (this.server.state.delete(this.key)) {
      const key = this.key;
      this.server.broadcast((view) => view.delete(key));
    }
  }
}

// ───────────── 시뮬레이션 도우미 ─────────────

export interface Client {
  userId: string;
  net: FakeNet;
  /** 지금까지 거친 연결 상태 */
  seen: Set<string>;
  controller: PlazaPresenceController;
  snap: () => PlazaPresenceSnapshot;
  /** 광장 상태가 바뀔 때마다 불림 (채팅 컨트롤러 연결용) */
  listeners: Set<(s: PlazaPresenceSnapshot) => void>;
}

export class Sim {
  readonly clock = new FakeClock();
  readonly rng: () => number;
  readonly server: FakeServer;
  readonly clients: Client[] = [];
  private tabSeq = 0;
  /** 채널 이름(topic)별 서버. 광장(server:main)과 모닥불(campfire:main)은 서로 다른 채널 */
  private readonly servers = new Map<string, FakeServer>();
  private readonly seed: number;

  constructor(seed: number) {
    this.seed = seed;
    this.rng = mulberry32(seed);
    this.server = this.serverFor("server:main");
  }

  serverFor(topic: string): FakeServer {
    let server = this.servers.get(topic);
    if (!server) {
      server = new FakeServer(this.clock, mulberry32(this.seed * 7919 + 1 + this.servers.size));
      this.servers.set(topic, server);
    }
    return server;
  }

  deps(net: FakeNet, seatStore?: PresenceDeps["seatStore"]): PresenceDeps {
    return {
      seatStore,
      createChannel: (topic, key) => new FakeChannel(this.serverFor(topic), key, net),
      removeChannel: (ch) => (ch as unknown as FakeChannel).leave(),
      now: () => this.clock.t,
      setTimeout: this.clock.setTimeout,
      clearTimeout: this.clock.clearTimeout,
      random: this.rng,
      newTabId: () => `tab-${String(++this.tabSeq).padStart(4, "0")}`,
    };
  }

  join(userId: string, capacity?: number, seatStore?: PresenceDeps["seatStore"]): Client {
    let last: PlazaPresenceSnapshot | null = null;
    const seen = new Set<string>();
    const listeners = new Set<(s: PlazaPresenceSnapshot) => void>();
    const net: FakeNet = { down: false, dropTracks: false, channels: new Set() };
    const controller = new PlazaPresenceController(
      "main",
      { userId, nickname: `닉-${userId}`, department: null },
      this.deps(net, seatStore),
      (s) => {
        last = s;
        seen.add(s.connection);
        for (const l of listeners) l(s);
      },
      capacity,
    );
    controller.start();
    const client = {
      userId,
      net,
      seen,
      controller,
      listeners,
      snap: () => last ?? controller.getSnapshot(),
    };
    this.clients.push(client);
    return client;
  }

  /** 이 클라이언트의 네트워크를 끊음 (열린 채널은 CHANNEL_ERROR) */
  netDown(client: Client) {
    client.net.down = true;
    for (const ch of [...client.net.channels]) ch.fail();
  }

  netUp(client: Client) {
    client.net.down = false;
  }

  leave(client: Client) {
    client.controller.stop();
    this.clients.splice(this.clients.indexOf(client), 1);
  }

  ready() {
    return this.clients.filter((c) => c.snap().connection === "ready");
  }

  /** ready인 모든 클라이언트가 같은 목록을 보고, 자리가 겹치지 않으며, 각자 자기 자신이 보임 */
  assertConverged(expectedReady?: number) {
    const ready = this.ready();
    assert.ok(ready.length > 0, "ready인 클라이언트가 없음");
    if (expectedReady !== undefined) assert.equal(ready.length, expectedReady, "ready 인원");
    const key = (s: PlazaPresenceSnapshot) =>
      JSON.stringify(s.users.map((u) => [u.userId, u.seatId, u.status]).sort());
    const first = ready[0]?.snap();
    for (const c of ready) {
      const s = c.snap();
      assert.equal(key(s), key(first!), "모든 클라이언트가 같은 목록");
      assert.equal(s.count, s.users.length);
      assert.equal(new Set(s.users.map((u) => u.seatId)).size, s.users.length, "자리 중복 없음");
      assert.equal(new Set(s.users.map((u) => u.userId)).size, s.users.length, "계정 중복 없음");
      assert.ok(s.users.some((u) => u.userId === c.userId), "내가 목록에 있음");
    }
    // 서버 상태와도 일치 (진 사람이 자리를 옮긴 뒤까지 끝났는지)
    const serverSeats = [...this.server.state.values()].map((m) => m.seatId);
    assert.equal(new Set(serverSeats).size, serverSeats.length, "서버 상태에서도 자리 중복 없음");
    assert.equal(this.server.rateLimitViolations, 0, "Presence 한도 초과 없음");
  }
}
