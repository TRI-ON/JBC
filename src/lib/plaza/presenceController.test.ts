/**
 * PlazaPresenceController 시나리오 테스트 (가짜 Realtime 서버: ./testing/fakeRealtime.ts).
 * 실제 Supabase가 아니므로 실제 지연·재연결 동작은 검증하지 않는다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { PlazaActionError, type PresenceDeps } from "./presenceController";
import { Sim } from "./testing/fakeRealtime";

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
