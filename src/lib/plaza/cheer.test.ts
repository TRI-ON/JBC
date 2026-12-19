import { test } from "node:test";
import assert from "node:assert/strict";
import { CHEER_COOLDOWN_MS } from "@/constants/plaza";
import type { PlazaCheer } from "@/types/plaza";
import {
  CHEER_SAME_SENDER_MS,
  CHEER_WINDOW_LIMIT,
  CHEER_WINDOW_MS,
  MAX_PENDING_CHEERS,
  PlazaCheerController,
  parseCheerPayload,
} from "./cheer";
import { PlazaActionError } from "./presenceController";
import { Sim, type Client } from "./testing/fakeRealtime";

test("parseCheerPayload: 모양 검사, 앞뒤 공백 제거, 빈 학과는 null", () => {
  assert.deepEqual(
    parseCheerPayload({ targetUserId: "a", senderNickname: " 별빛 ", senderDepartment: " " }),
    { targetUserId: "a", senderNickname: "별빛", senderDepartment: null },
  );
  assert.deepEqual(
    parseCheerPayload({ targetUserId: "a", senderNickname: "x".repeat(50), senderDepartment: null })
      ?.senderNickname.length,
    30,
  );
  assert.equal(parseCheerPayload({ targetUserId: "", senderNickname: "a", senderDepartment: null }), null);
  assert.equal(parseCheerPayload({ targetUserId: "a", senderNickname: "  ", senderDepartment: null }), null);
  assert.equal(parseCheerPayload({ targetUserId: "a", senderNickname: "b", senderDepartment: 3 }), null);
  assert.equal(parseCheerPayload("cheer"), null);
});

function withCheer(sim: Sim, client: Client, department: string | null = null) {
  const box: { cheers: PlazaCheer[] } = { cheers: [] };
  let seq = 0;
  const cheer = new PlazaCheerController(
    { userId: client.userId, nickname: `닉-${client.userId}`, department },
    client.controller,
    () => `${client.userId}-cheer-${++seq}`,
    (c) => (box.cheers = c),
    () => sim.clock.t,
  );
  cheer.start();
  return { cheer, box };
}

test("응원은 받는 사람에게만 가고, 보낸 사람 userId는 payload에 없음", async () => {
  for (let seed = 1; seed <= 16; seed++) {
    const sim = new Sim(seed);
    const a = sim.join("a");
    const b = sim.join("b");
    const c = sim.join("c");
    const ca = withCheer(sim, a, "컴퓨터공학과");
    const cb = withCheer(sim, b);
    const cc = withCheer(sim, c);
    await sim.clock.advance(3_000);

    ca.cheer.send("b");
    await sim.clock.advance(500);
    assert.equal(cb.box.cheers.length, 1);
    assert.deepEqual(cb.box.cheers[0], {
      id: "b-cheer-1",
      targetUserId: "b",
      senderNickname: "닉-a",
      senderDepartment: "컴퓨터공학과",
    });
    assert.equal(ca.box.cheers.length, 0, "보낸 사람에게는 안 옴");
    assert.equal(cc.box.cheers.length, 0, "다른 사람에게는 안 보임");

    cb.cheer.shown("b-cheer-1");
    assert.equal(cb.box.cheers.length, 0);
  }
});

test("여러 명이 동시에 보내면 모두 도착", async () => {
  const sim = new Sim(7);
  const target = sim.join("t");
  const ct = withCheer(sim, target);
  const senders = Array.from({ length: 5 }, (_, i) => withCheer(sim, sim.join(`s${i}`)));
  await sim.clock.advance(3_000);
  for (const s of senders) s.cheer.send("t");
  await sim.clock.advance(500);
  assert.equal(ct.box.cheers.length, 5);
  assert.equal(new Set(ct.box.cheers.map((x) => x.id)).size, 5);
});

test("입장 전 / 나 자신 / 광장에 없는 사람에게는 보낼 수 없음", async () => {
  const sim = new Sim(9);
  const a = sim.join("a");
  sim.join("b");
  const ca = withCheer(sim, a);
  const code = (fn: () => void) => {
    try {
      fn();
    } catch (e) {
      return e instanceof PlazaActionError ? e.code : "other";
    }
    return null;
  };
  assert.equal(code(() => ca.cheer.send("b")), "NOT_READY");
  await sim.clock.advance(3_000);
  assert.equal(code(() => ca.cheer.send("a")), "NO_TARGET");
  assert.equal(code(() => ca.cheer.send("nobody")), "NO_TARGET");
  assert.equal(code(() => ca.cheer.send("b")), null);
});

test("표시 안 된 응원은 최대 개수까지만 쌓임, stop 후에는 안 받음", async () => {
  const sim = new Sim(11);
  const target = sim.join("t");
  const sender = sim.join("s");
  const ct = withCheer(sim, target);
  await sim.clock.advance(3_000);
  // 받는 쪽 제한(10초에 5개)에 걸리지 않게 나눠서 보냄
  for (let i = 0; i < MAX_PENDING_CHEERS + 5; i++) {
    sender.controller.broadcast("cheer", {
      targetUserId: "t",
      senderNickname: `n${i}`,
      senderDepartment: null,
    });
    await sim.clock.advance(CHEER_WINDOW_MS / CHEER_WINDOW_LIMIT + 1);
  }
  await sim.clock.advance(500);
  assert.equal(ct.box.cheers.length, MAX_PENDING_CHEERS);

  ct.cheer.stop();
  sender.controller.broadcast("cheer", { targetUserId: "t", senderNickname: "late", senderDepartment: null });
  await sim.clock.advance(500);
  assert.equal(ct.box.cheers.length, MAX_PENDING_CHEERS);
});

test("변조 클라이언트가 연속으로 보내도 받는 쪽에서 걸러짐", async () => {
  const sim = new Sim(13);
  const target = sim.join("t");
  const bad = sim.join("bad");
  const ct = withCheer(sim, target);
  await sim.clock.advance(3_000);
  const send = (nickname: string) =>
    bad.controller.broadcast("cheer", { targetUserId: "t", senderNickname: nickname, senderDepartment: null });

  // 같은 이름으로 연타: 30초에 1번만
  for (let i = 0; i < 10; i++) send("같은이름");
  await sim.clock.advance(500);
  assert.equal(ct.box.cheers.length, 1);
  await sim.clock.advance(CHEER_SAME_SENDER_MS);
  send("같은이름");
  await sim.clock.advance(500);
  assert.equal(ct.box.cheers.length, 2);

  // 이름을 바꿔 가며 쏟아내도 10초에 5개까지만
  await sim.clock.advance(CHEER_WINDOW_MS);
  for (let i = 0; i < 20; i++) send(`가짜${i}`);
  await sim.clock.advance(500);
  assert.equal(ct.box.cheers.length, 2 + CHEER_WINDOW_LIMIT);
});

test("시연: 15명이 동시에 한 명에게 보내도 모두 표시", async () => {
  const sim = new Sim(17);
  const target = sim.join("t");
  const ct = withCheer(sim, target);
  const senders = Array.from({ length: CHEER_WINDOW_LIMIT }, (_, i) => withCheer(sim, sim.join(`s${i}`)));
  await sim.clock.advance(5_000);
  for (const s of senders) s.cheer.send("t");
  await sim.clock.advance(500);
  assert.equal(ct.box.cheers.length, CHEER_WINDOW_LIMIT);
});

test("보내는 쪽 쿨다운: 같은 사람에게 30초 안에 다시 보내면 TOO_FAST, 30초 뒤엔 다시 도착", async () => {
  const sim = new Sim(19);
  const a = sim.join("a");
  const b = sim.join("b");
  const c = sim.join("c");
  const ca = withCheer(sim, a);
  const cb = withCheer(sim, b);
  const cc = withCheer(sim, c);
  await sim.clock.advance(3_000);

  ca.cheer.send("b");
  assert.throws(() => ca.cheer.send("b"), (e) => e instanceof PlazaActionError && e.code === "TOO_FAST");
  ca.cheer.send("c"); // 다른 사람에게는 바로 가능
  await sim.clock.advance(500);
  assert.equal(cb.box.cheers.length, 1);
  assert.equal(cc.box.cheers.length, 1);

  // 정확히 쿨다운이 끝난 순간 다시 보내도 (전송 지연 차이가 있어도) 받는 쪽에서 버리지 않음
  await sim.clock.advance(CHEER_COOLDOWN_MS - 500);
  ca.cheer.send("b");
  await sim.clock.advance(500);
  assert.equal(cb.box.cheers.length, 2);
});
