import { test } from "node:test";
import assert from "node:assert/strict";
import type { PlazaUser } from "@/types/plaza";
import type { Seat } from "@/constants/seats";
import { SEATS } from "@/constants/seats";
import {
  PLAZA_CAPACITY,
  PresenceBudget,
  flattenPresenceState,
  parsePlazaUser,
  pickRandomFreeSeat,
  resolvePlaza,
  seatForLoser,
} from "./presence";

function u(
  userId: string,
  seatId: Seat["id"],
  opts: Partial<PlazaUser> = {},
): PlazaUser {
  return {
    userId,
    nickname: userId,
    department: null,
    seatId,
    status: null,
    joinedAt: 1000,
    seatedAt: 1000,
    tabId: `tab-${userId}`,
    ...opts,
  };
}

function shuffle<T>(arr: T[], seed: number): T[] {
  const a = [...arr];
  let s = seed;
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 1103515245 + 12345) % 2147483648;
    const j = s % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

test("빈 목록", () => {
  const r = resolvePlaza([]);
  assert.deepEqual(r.users, []);
  assert.equal(r.admittedCount, 0);
});

test("같은 계정은 가장 새 탭만 남고 옛 탭은 replaced", () => {
  const r = resolvePlaza([
    u("a", "spawn-1", { tabId: "t1", joinedAt: 1000 }),
    u("a", "spawn-2", { tabId: "t2", joinedAt: 2000 }),
  ]);
  assert.equal(r.users.length, 1);
  assert.equal(r.users[0].tabId, "t2");
  assert.deepEqual(r.replacedTabIds, ["t1"]);
  assert.equal(r.admittedCount, 1);
});

test("같은 joinedAt의 두 탭은 tabId 큰 쪽이 남음", () => {
  const r = resolvePlaza([
    u("a", "spawn-1", { tabId: "tb" }),
    u("a", "spawn-2", { tabId: "ta" }),
  ]);
  assert.equal(r.users[0].tabId, "tb");
  assert.deepEqual(r.replacedTabIds, ["ta"]);
});

test("정원: 가장 이른 joinedAt 순으로 capacity명, 동률은 userId", () => {
  const list = [
    u("c", "spawn-3", { joinedAt: 1 }),
    u("b", "spawn-2", { joinedAt: 2 }),
    u("a", "spawn-1", { joinedAt: 2 }),
    u("d", "spawn-4", { joinedAt: 3 }),
  ];
  const r = resolvePlaza(list, 2);
  assert.deepEqual(
    r.users.map((x) => x.userId),
    ["c", "a"],
  );
  assert.deepEqual(r.overCapacityUserIds, ["b", "d"]);
  assert.equal(r.admittedCount, 2);
});

test("정원 순번은 계정의 가장 이른 탭 기준 (새로고침 중에도 순번 유지)", () => {
  const list = [
    u("a", "spawn-1", { tabId: "old", joinedAt: 1 }),
    u("b", "spawn-2", { joinedAt: 5 }),
    u("a", "spawn-1", { tabId: "new", joinedAt: 10 }),
  ];
  const r = resolvePlaza(list, 1);
  assert.deepEqual(r.users.map((x) => x.tabId), ["new"]);
  assert.deepEqual(r.overCapacityUserIds, ["b"]);
});

test("자리 충돌: seatedAt 빠른 쪽이 소유, 진 사람은 빈 spawn으로 미리 그려짐", () => {
  const r = resolvePlaza([
    u("a", "bench-1", { seatedAt: 2000 }),
    u("b", "bench-1", { seatedAt: 1500 }),
  ]);
  assert.deepEqual(r.seatLoserUserIds, ["a"]);
  assert.equal(r.seatLosers[0].seatId, "bench-1");
  assert.equal(seatForLoser(r, "a"), "spawn-1");
  assert.equal(seatForLoser(r, "b"), null);
  const seats = Object.fromEntries(r.users.map((x) => [x.userId, x.seatId]));
  assert.deepEqual(seats, { a: "spawn-1", b: "bench-1" });
});

test("자리 충돌 동률은 userId 작은 쪽이 소유", () => {
  const r = resolvePlaza([u("b", "bench-2"), u("a", "bench-2")]);
  assert.deepEqual(r.seatLoserUserIds, ["b"]);
});

test("진 사람끼리 겹치지 않게 빈 spawn을 번호순으로 배정", () => {
  const r = resolvePlaza([
    u("w", "spawn-1", { seatedAt: 1 }),
    u("x", "spawn-1", { seatedAt: 3 }),
    u("y", "spawn-1", { seatedAt: 2 }),
    u("z", "spawn-3", { seatedAt: 1 }),
    u("q", "spawn-3", { seatedAt: 5 }),
  ]);
  assert.deepEqual(r.seatLoserUserIds, ["y", "x", "q"]);
  assert.equal(seatForLoser(r, "y"), "spawn-2");
  assert.equal(seatForLoser(r, "x"), "spawn-4");
  assert.equal(seatForLoser(r, "q"), "spawn-5");
  const seats = r.users.map((x) => x.seatId);
  assert.equal(new Set(seats).size, seats.length);
});

test("입력 순서와 무관하게 같은 결과", () => {
  const list: PlazaUser[] = [];
  for (let i = 0; i < 40; i++) {
    const id = `u${String(i).padStart(2, "0")}`;
    list.push(
      u(id, i % 3 === 0 ? "bench-1" : (`spawn-${(i % 7) + 1}` as Seat["id"]), {
        joinedAt: 1000 + (i % 5),
        seatedAt: 2000 + (i % 4),
      }),
    );
    if (i % 6 === 0) list.push(u(id, "spawn-9", { tabId: `dup-${id}`, joinedAt: 900 }));
  }
  const base = JSON.stringify(resolvePlaza(list));
  for (let seed = 1; seed <= 20; seed++) {
    assert.equal(JSON.stringify(resolvePlaza(shuffle(list, seed))), base);
  }
});

test("정원 30명이 모두 같은 자리에 와도 그려지는 자리는 모두 다름", () => {
  const list = Array.from({ length: 45 }, (_, i) =>
    u(`u${String(i).padStart(2, "0")}`, "bench-3", { joinedAt: i, seatedAt: 1000 - i }),
  );
  const r = resolvePlaza(list);
  assert.equal(r.admittedCount, 30);
  assert.equal(r.users.length, 30);
  assert.equal(r.overCapacityUserIds.length, 15);
  assert.equal(new Set(r.users.map((x) => x.seatId)).size, 30);
});

test("pickRandomFreeSeat: 남이 앉은 자리·벤치는 고르지 않고, 내 자리는 비어 있는 것으로 봄", () => {
  const users = Array.from({ length: 29 }, (_, i) =>
    u(`o${i}`, `spawn-${i + 1}` as Seat["id"]),
  );
  assert.equal(pickRandomFreeSeat(users, "me", () => 0.99), "spawn-30");
  const full = [...users, u("o29", "spawn-30")];
  assert.equal(pickRandomFreeSeat(full, "me"), null);
  assert.equal(pickRandomFreeSeat(full, "o29", () => 0), "spawn-30");
  for (let i = 0; i < 50; i++) {
    const s = pickRandomFreeSeat([], "me");
    assert.ok(s?.startsWith("spawn-"));
  }
});

test("parsePlazaUser / flattenPresenceState: 잘못된 값은 버리고 presence_ref 제거", () => {
  const good = { ...u("a", "bench-1"), presence_ref: "ref" };
  assert.deepEqual(parsePlazaUser(good), u("a", "bench-1"));
  assert.equal(parsePlazaUser({ ...good, seatId: "bench-99" }), null);
  assert.equal(parsePlazaUser({ ...good, status: "sleep" }), null);
  assert.equal(parsePlazaUser({ ...good, joinedAt: "1" }), null);
  assert.equal(parsePlazaUser(null), null);
  const flat = flattenPresenceState({ t1: [good, { junk: true }], t2: [] });
  assert.equal(flat.length, 1);
});

test("PresenceBudget: 31초 창에서 5회", () => {
  const b = new PresenceBudget();
  for (let i = 0; i < 5; i++) assert.ok(b.consume(i * 1000));
  assert.equal(b.remaining(5000), 0);
  assert.equal(b.consume(5000), false);
  assert.equal(b.msUntilSlot(5000), 26_000);
  assert.equal(b.remaining(30_999), 0);
  assert.equal(b.remaining(31_000), 1);
  assert.ok(b.consume(31_000));
  assert.equal(b.msUntilSlot(31_000), 1000);
});

test("정원은 spawn 자리 수 이하여야 함 (진 사람이 옮겨 갈 빈자리가 항상 있도록)", () => {
  const spawnCount = SEATS.filter((s) => s.type === "spawn").length;
  assert.ok(PLAZA_CAPACITY <= spawnCount, `정원 ${PLAZA_CAPACITY} > spawn ${spawnCount}`);
});

test("빈 spawn이 모자라도(정원 > spawn) 진 사람이 목록에서 빠지지 않음", () => {
  const list = Array.from({ length: 35 }, (_, i) =>
    u(`u${String(i).padStart(2, "0")}`, "spawn-1", { seatedAt: i }),
  );
  const r = resolvePlaza(list, 35);
  assert.equal(r.users.length, 35);
});
