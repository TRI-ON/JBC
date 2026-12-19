/**
 * PlazaPresenceController 시나리오 테스트.
 * 메모리 가짜 Realtime 서버 + 가짜 시계로 동시 입장·중복 접속·벤치 충돌·정원 초과를 시뮬레이션한다.
 * 실제 Supabase가 아니므로 실제 지연·재연결 동작은 검증하지 않는다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PlazaActionError,
  PlazaPresenceController,
  type PlazaPresenceSnapshot,
  type PresenceChannel,
  type PresenceDeps,
} from "./presenceController";

// ───────────── 가짜 시계 ─────────────

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class FakeClock {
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

class FakeServer {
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
interface FakeNet {
  /** true면 새 채널은 10초 뒤 TIMED_OUT, track은 서버에 안 닿음 */
  down: boolean;
  /** true면 track이 서버에 안 닿음 (전송 유실) */
  dropTracks: boolean;
  channels: Set<FakeChannel>;
}

class FakeChannel implements PresenceChannel {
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

  on(_type: "presence", _filter: { event: "sync" }, cb: () => void) {
    this.syncCb = cb;
    return this;
  }

  /** 같은 연결로 가는 메시지는 보낸 순서대로 도착 */
  deliver(apply: (view: Map<string, Meta>) => void) {
    const clock = this.server.clock;
    const at = Math.max(clock.t + this.server.latency(), this.lastDeliverAt);
    this.lastDeliverAt = at;
    clock.setTimeout(() => {
      if (this.closed) return;
      apply(this.view);
      this.syncCb?.();
    }, at - clock.t);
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

interface Client {
  userId: string;
  net: FakeNet;
  /** 지금까지 거친 연결 상태 */
  seen: Set<string>;
  controller: PlazaPresenceController;
  snap: () => PlazaPresenceSnapshot;
}

class Sim {
  readonly clock = new FakeClock();
  readonly rng: () => number;
  readonly server: FakeServer;
  readonly clients: Client[] = [];
  private tabSeq = 0;

  constructor(seed: number) {
    this.rng = mulberry32(seed);
    this.server = new FakeServer(this.clock, mulberry32(seed * 7919 + 1));
  }

  deps(net: FakeNet, seatStore?: PresenceDeps["seatStore"]): PresenceDeps {
    return {
      seatStore,
      createChannel: (_topic, key) => new FakeChannel(this.server, key, net),
      removeChannel: (ch) => (ch as FakeChannel).leave(),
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
    const net: FakeNet = { down: false, dropTracks: false, channels: new Set() };
    const controller = new PlazaPresenceController(
      "main",
      { userId, nickname: `닉-${userId}`, department: null },
      this.deps(net, seatStore),
      (s) => {
        last = s;
        seen.add(s.connection);
      },
      capacity,
    );
    controller.start();
    const client = { userId, net, seen, controller, snap: () => last ?? controller.getSnapshot() };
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

const SEEDS = Array.from({ length: 32 }, (_, i) => i + 1);

// ───────────── 시나리오 ─────────────

test("5명 동시 입장 → 모두 ready, 같은 목록, 자리 안 겹침", async () => {
  for (const seed of SEEDS) {
    const sim = new Sim(seed);
    for (let i = 0; i < 5; i++) sim.join(`u${i}`);
    await sim.clock.advance(5_000);
    sim.assertConverged(5);
    for (const c of sim.clients) assert.equal(c.snap().users.length, 5);
    for (const c of sim.clients) {
      const me = c.snap().users.find((u) => u.userId === c.userId)!;
      assert.equal(me.status, null, "입장 직후 상태 없음");
      assert.ok(me.seatId.startsWith("spawn-"), "입장은 운동장 자리");
    }
  }
});

test("빈 광장: sync가 안 와도 1.5초 fallback으로 입장", async () => {
  const sim = new Sim(1);
  const a = sim.join("solo");
  await sim.clock.advance(1_000);
  assert.equal(a.snap().connection, "connecting");
  await sim.clock.advance(2_000);
  sim.assertConverged(1);
});

test("중복 접속: 새 탭이 자리·상태를 이어받고 옛 탭은 replaced", async () => {
  for (const seed of SEEDS) {
    const sim = new Sim(seed);
    const other = sim.join("other");
    const old = sim.join("me");
    await sim.clock.advance(3_000);
    old.controller.setStatus("study");
    await sim.clock.advance(1_000);
    const before = old.snap().users.find((u) => u.userId === "me")!;

    const fresh = sim.join("me");
    await sim.clock.advance(3_000);
    assert.equal(old.snap().connection, "replaced");
    assert.equal(fresh.snap().connection, "ready");
    const after = fresh.snap().users.find((u) => u.userId === "me")!;
    assert.equal(after.seatId, before.seatId);
    assert.equal(after.status, "study");
    const others = other.snap().users.filter((u) => u.userId === "me");
    assert.equal(others.length, 1, "다른 사람 화면에 나는 한 명");
    sim.clients.splice(sim.clients.indexOf(old), 1);
    sim.assertConverged(2);
  }
});

test("상태 연타: 남은 예산이 2 이하면 TOO_FAST, 한도 초과는 일어나지 않음", async () => {
  const sim = new Sim(3);
  const a = sim.join("a");
  await sim.clock.advance(3_000);
  assert.throws(() => sim.clients[0].controller.claimBench("spawn-1"), { name: "PlazaActionError" });
  a.controller.setStatus("study");
  a.controller.setStatus("assignment");
  assert.throws(
    () => a.controller.setStatus("rest"),
    (e: unknown) => e instanceof PlazaActionError && e.code === "TOO_FAST",
  );
  a.controller.setStatus("assignment"); // 같은 값은 무시 (예산 안 씀)
  await sim.clock.advance(1_000);
  assert.equal(a.snap().users[0].status, "assignment");
  await sim.clock.advance(31_000);
  a.controller.setStatus("rest");
  await sim.clock.advance(1_000);
  assert.equal(a.snap().users[0].status, "rest");
  sim.assertConverged(1);
});

test("벤치 동시 클릭: 한 명만 앉고, 진 사람은 운동장으로 + BENCH_TAKEN 알림", async () => {
  for (const seed of SEEDS) {
    const sim = new Sim(seed);
    const a = sim.join("a");
    const b = sim.join("b");
    const c = sim.join("c");
    await sim.clock.advance(3_000);
    a.controller.claimBench("bench-2");
    await sim.clock.advance(Math.floor(sim.rng() * 5));
    b.controller.claimBench("bench-2");
    await sim.clock.advance(3_000);
    sim.assertConverged(3);
    const onBench = c.snap().users.filter((u) => u.seatId === "bench-2");
    assert.equal(onBench.length, 1);
    const loser = onBench[0].userId === "a" ? b : a;
    assert.equal(loser.snap().notice?.kind, "BENCH_TAKEN");
    assert.ok(loser.snap().users.find((u) => u.userId === loser.userId)!.seatId.startsWith("spawn-"));
    const winner = loser === a ? b : a;
    assert.equal(winner.snap().notice, null);
  }
});

test("이미 찬 벤치는 SEAT_TAKEN, 벤치가 아니면 NO_BENCH, 일어나면 운동장으로", async () => {
  const sim = new Sim(5);
  const a = sim.join("a");
  const b = sim.join("b");
  await sim.clock.advance(3_000);
  a.controller.claimBench("bench-5");
  await sim.clock.advance(1_000);
  assert.throws(
    () => b.controller.claimBench("bench-5"),
    (e: unknown) => e instanceof PlazaActionError && e.code === "SEAT_TAKEN",
  );
  assert.throws(
    () => b.controller.claimBench("spawn-3"),
    (e: unknown) => e instanceof PlazaActionError && e.code === "NO_BENCH",
  );
  assert.throws(
    () => b.controller.standUp(),
    (e: unknown) => e instanceof PlazaActionError && e.code === "NO_BENCH",
  );
  a.controller.standUp();
  await sim.clock.advance(1_000);
  assert.ok(b.snap().users.find((u) => u.userId === "a")!.seatId.startsWith("spawn-"));
  sim.assertConverged(2);
});

test("33명 동시 입장 → 30명 ready·3명 full, 3명이 나가면 대기자가 자동 입장", async () => {
  for (const seed of SEEDS) {
    const sim = new Sim(seed);
    for (let i = 0; i < 33; i++) sim.join(`u${String(i).padStart(2, "0")}`);
    await sim.clock.advance(5_000);
    sim.assertConverged(30);
    const full = sim.clients.filter((c) => c.snap().connection === "full");
    assert.equal(full.length, 3);
    for (const c of sim.ready()) assert.equal(c.snap().count, 30);

    for (const c of sim.ready().slice(0, 3)) sim.leave(c);
    await sim.clock.advance(20_000);
    sim.assertConverged(30);
    assert.equal(sim.clients.filter((c) => c.snap().connection === "full").length, 0);
  }
});

// ───────────── 끊김 / 재접속 ─────────────

test("잠깐 끊김(와이파이 전환): 다시 연결 중 → 같은 자리·상태로 복구, 오류 화면 없음", async () => {
  for (const seed of SEEDS) {
    const sim = new Sim(seed);
    const a = sim.join("a");
    const b = sim.join("b");
    await sim.clock.advance(3_000);
    a.controller.setStatus("study");
    await sim.clock.advance(1_000);
    const before = b.snap().users.find((u) => u.userId === "a")!;

    sim.netDown(a);
    await sim.clock.advance(100);
    assert.equal(a.snap().connection, "reconnecting");
    await sim.clock.advance(2_900);
    sim.netUp(a);
    await sim.clock.advance(15_000);

    assert.ok(!a.seen.has("error"), "오류 화면이 뜨면 안 됨");
    sim.assertConverged(2);
    const after = b.snap().users.find((u) => u.userId === "a")!;
    assert.equal(after.seatId, before.seatId, "자리 유지");
    assert.equal(after.status, "study", "상태 유지");
    assert.equal(after.tabId, before.tabId, "같은 탭으로 복구");
  }
});

test("오래 끊김: 4번 재시도 후 오류 → 네트워크·화면 복귀(resume) 때 다시 접속", async () => {
  const sim = new Sim(21);
  const a = sim.join("a");
  sim.join("b");
  await sim.clock.advance(3_000);
  sim.netDown(a);
  await sim.clock.advance(30_000);
  assert.equal(a.snap().connection, "reconnecting", "재시도 중에는 오류 화면 없음");
  await sim.clock.advance(60_000);
  assert.equal(a.snap().connection, "error");
  const channelsWhileError = a.net.channels.size;
  await sim.clock.advance(60_000);
  assert.equal(a.snap().connection, "error", "횟수를 넘기면 더 시도하지 않음");
  assert.equal(a.net.channels.size, channelsWhileError);

  sim.netUp(a);
  a.controller.resume();
  await sim.clock.advance(5_000);
  sim.assertConverged(2);
});

test("Presence 한도 초과로 닫히면 재시도하지 않고 오류, resume도 무시", async () => {
  const sim = new Sim(22);
  const a = sim.join("a");
  await sim.clock.advance(3_000);
  for (const ch of [...a.net.channels]) ch.fail("ClientPresenceRateLimitReached");
  await sim.clock.advance(100);
  assert.equal(a.snap().connection, "error");
  assert.ok(!a.seen.has("reconnecting"));
  a.controller.resume();
  await sim.clock.advance(20_000);
  assert.equal(a.snap().connection, "error");
  assert.equal(a.net.channels.size, 0, "새 채널을 열지 않음");
});

test("입장 track이 유실되면 10초 뒤 재접속해서 입장", async () => {
  const sim = new Sim(23);
  sim.join("b");
  await sim.clock.advance(3_000);
  const a = sim.join("a");
  a.net.dropTracks = true;
  await sim.clock.advance(5_000);
  assert.equal(a.snap().connection, "connecting");
  a.net.dropTracks = false;
  await sim.clock.advance(20_000);
  assert.ok(!a.seen.has("error"));
  sim.assertConverged(2);
});

test("붙자마자 계속 끊기면(30초 안정 전) 재접속 횟수가 쌓여 결국 멈춤", async () => {
  const sim = new Sim(24);
  const a = sim.join("a");
  await sim.clock.advance(3_000);
  for (let i = 0; i < 10 && a.snap().connection !== "error"; i++) {
    for (const ch of [...a.net.channels]) ch.fail();
    await sim.clock.advance(5_000);
  }
  assert.equal(a.snap().connection, "error");
});

test("30초 넘게 안정적이면 재접속 횟수가 초기화되어 다음 끊김도 복구", async () => {
  const sim = new Sim(25);
  const a = sim.join("a");
  await sim.clock.advance(3_000);
  for (let i = 0; i < 6; i++) {
    for (const ch of [...a.net.channels]) ch.fail();
    await sim.clock.advance(40_000);
    assert.equal(a.snap().connection, "ready", `${i + 1}번째 끊김 후 복구`);
  }
  sim.assertConverged(1);
});

test("중복 접속으로 새 탭을 열어도 정원 순번 유지 (joinedAt = 옛 탭 + 1ms)", async () => {
  const sim = new Sim(31);
  const old = sim.join("me");
  await sim.clock.advance(3_000);
  const oldJoinedAt = old.snap().users.find((u) => u.userId === "me")!.joinedAt;
  sim.join("other");
  await sim.clock.advance(20_000);
  const fresh = sim.join("me");
  await sim.clock.advance(3_000);
  assert.equal(old.snap().connection, "replaced");
  const mine = fresh.snap().users.find((u) => u.userId === "me")!;
  assert.equal(mine.joinedAt, oldJoinedAt + 1);
  const other = fresh.snap().users.find((u) => u.userId === "other")!;
  assert.ok(mine.joinedAt < other.joinedAt, "나중에 들어온 사람보다 앞 순번");
});

/** 탭 하나의 sessionStorage 흉내 */
function memoryStore() {
  let v: string | null = null;
  return { load: () => v, save: (x: string) => void (v = x) };
}

test("새로고침: 옛 탭이 바로 나가도 저장해 둔 같은 자리·상태로 돌아옴", async () => {
  const sim = new Sim(41);
  const other = sim.join("other");
  const store = memoryStore();
  const me = sim.join("me", undefined, store);
  await sim.clock.advance(3_000);
  me.controller.setStatus("study");
  await sim.clock.advance(1_000);
  const before = me.snap().users.find((u) => u.userId === "me")!;

  sim.leave(me); // 새로고침 = 옛 탭 즉시 퇴장
  await sim.clock.advance(500);
  const again = sim.join("me", undefined, store);
  await sim.clock.advance(3_000);

  const after = again.snap().users.find((u) => u.userId === "me")!;
  assert.equal(again.snap().connection, "ready");
  assert.equal(after.seatId, before.seatId);
  assert.equal(after.status, "study");
  const seenByOther = other.snap().users.find((u) => u.userId === "me")!;
  assert.equal(seenByOther.seatId, before.seatId);
  sim.assertConverged(2);
});

test("새로고침 사이에 남이 그 자리에 앉았으면 다른 빈자리로", async () => {
  const sim = new Sim(42);
  const store = memoryStore();
  const me = sim.join("me", undefined, store);
  await sim.clock.advance(3_000);
  const mySeat = me.snap().users.find((u) => u.userId === "me")!.seatId;
  sim.leave(me);
  // 내 자리를 저장해 둔 다른 사람이 먼저 들어옴 (같은 자리를 고르게 강제)
  const otherStore = memoryStore();
  otherStore.save(store.load()!.replace(/"userId":"me"/, '"userId":"other"'));
  sim.join("other", undefined, otherStore);
  await sim.clock.advance(3_000);
  const again = sim.join("me", undefined, store);
  await sim.clock.advance(3_000);
  const seats = again.snap().users.map((u) => [u.userId, u.seatId]);
  assert.deepEqual(seats.find(([id]) => id === "other")![1], mySeat);
  assert.notEqual(seats.find(([id]) => id === "me")![1], mySeat);
  sim.assertConverged(2);
});

test("저장된 자리는 다른 계정이거나 10분이 지났거나 값이 깨졌으면 쓰지 않음", async () => {
  const sim = new Sim(43);
  const store = memoryStore();
  const me = sim.join("me", undefined, store);
  await sim.clock.advance(3_000);
  me.controller.setStatus("rest");
  await sim.clock.advance(1_000);
  sim.leave(me);
  const saved = store.load()!;

  const wrongUser = memoryStore();
  wrongUser.save(saved);
  const b = sim.join("someone-else", undefined, wrongUser);
  await sim.clock.advance(3_000);
  assert.equal(b.snap().users.find((u) => u.userId === "someone-else")!.status, null);
  sim.leave(b);

  await sim.clock.advance(10 * 60_000 + 1);
  const late = sim.join("me", undefined, store);
  await sim.clock.advance(3_000);
  assert.equal(late.snap().users.find((u) => u.userId === "me")!.status, null);
  sim.leave(late);

  const broken = memoryStore();
  broken.save("{not json");
  const c = sim.join("me", undefined, broken);
  await sim.clock.advance(3_000);
  assert.equal(c.snap().connection, "ready");
});
