/**
 * 모닥불 채팅 송수신 테스트 (가짜 Realtime 서버: ./testing/fakeRealtime.ts).
 * 광장(server:main)과 모닥불(campfire:main)은 가짜 서버에서도 서로 다른 채널로 돈다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CHAT_MAX_LENGTH,
  CHAT_SEND_INTERVAL_MS,
  CAMPFIRE_RETRY_MS,
  MAX_PENDING_CHATS,
  PlazaChatController,
  normalizeChatText,
  parseChatPayload,
  type CampfireChannel,
  type PlazaChat,
} from "./chat";
import { PlazaActionError } from "./presenceController";
import { FakeChannel, Sim, type Client } from "./testing/fakeRealtime";

function withChat(sim: Sim, client: Client) {
  const box: { chats: PlazaChat[]; ready: boolean } = { chats: [], ready: false };
  let seq = 0;
  let channelSeq = 0;
  const chat = new PlazaChatController(
    "main",
    client.userId,
    client.controller,
    {
      createChannel: (topic) =>
        new FakeChannel(
          sim.serverFor(topic),
          `${client.userId}-fire-${++channelSeq}`,
          client.net,
        ) as unknown as CampfireChannel,
      removeChannel: (ch) => (ch as unknown as FakeChannel).leave(),
      now: () => sim.clock.t,
      setTimeout: sim.clock.setTimeout,
      clearTimeout: sim.clock.clearTimeout,
      newId: () => `${client.userId}-chat-${++seq}`,
    },
    (c) => (box.chats = c),
    (r) => (box.ready = r),
  );
  client.listeners.add((s) => chat.update(s));
  chat.start();
  return { chat, box };
}

const code = (fn: () => void) => {
  try {
    fn();
  } catch (e) {
    return e instanceof PlazaActionError ? e.code : "other";
  }
  return null;
};

/** 모닥불 채널에 지금 붙어 있는 사람 수 */
const campfireCount = (sim: Sim) => sim.serverFor("campfire:main").channels.size;

test("normalizeChatText / parseChatPayload: 공백 정리, 50자 자르기, 잘못된 값 무시", () => {
  assert.equal(normalizeChatText("  안녕   하세요 \n"), "안녕 하세요");
  assert.equal(normalizeChatText("   "), null);
  assert.equal(normalizeChatText(3), null);
  assert.equal(normalizeChatText("가".repeat(80))!.length, CHAT_MAX_LENGTH);
  // 이모지처럼 두 글자로 저장되는 문자도 반으로 잘리지 않음
  assert.equal(Array.from(normalizeChatText("🍠".repeat(60))!).length, CHAT_MAX_LENGTH);
  assert.deepEqual(parseChatPayload({ userId: "a", text: " 안녕 " }), { userId: "a", text: "안녕" });
  assert.equal(parseChatPayload({ userId: "", text: "x" }), null);
  assert.equal(parseChatPayload({ userId: "a", text: "" }), null);
  assert.equal(parseChatPayload("chat"), null);
});

test("벤치 두 명 + 운동장 한 명: 벤치는 내용, 운동장은 누가 말하는지만, 나는 바로 내 말풍선", async () => {
  for (let seed = 1; seed <= 12; seed++) {
    const sim = new Sim(seed);
    const a = sim.join("a");
    const b = sim.join("b");
    const c = sim.join("c");
    const ca = withChat(sim, a);
    const cb = withChat(sim, b);
    const cc = withChat(sim, c);
    await sim.clock.advance(3_000);
    a.controller.claimBench("bench-1");
    b.controller.claimBench("bench-2");
    await sim.clock.advance(2_000);
    assert.equal(campfireCount(sim), 2, "벤치에 앉은 두 명만 모닥불 채널에 붙음");

    ca.chat.send("  안녕하세요  ");
    assert.deepEqual(ca.box.chats, [{ id: "a-chat-1", userId: "a", text: "안녕하세요" }]);
    await sim.clock.advance(500);
    assert.deepEqual(cb.box.chats, [{ id: "b-chat-1", userId: "a", text: "안녕하세요" }]);
    assert.deepEqual(cc.box.chats, [{ id: "c-chat-1", userId: "a", text: null }]);

    cb.chat.shown("b-chat-1");
    assert.equal(cb.box.chats.length, 0);
  }
});

test("보내기 실패: 입장 전 / 운동장 / 공백 / 2초 안에 다시", async () => {
  const sim = new Sim(5);
  const a = sim.join("a");
  const ca = withChat(sim, a);
  assert.equal(code(() => ca.chat.send("hi")), "NOT_READY");
  await sim.clock.advance(3_000);
  assert.equal(code(() => ca.chat.send("hi")), "NO_BENCH");
  a.controller.claimBench("bench-3");
  await sim.clock.advance(2_000);
  assert.equal(code(() => ca.chat.send("   ")), "EMPTY");
  assert.equal(code(() => ca.chat.send("첫 번째")), null);
  assert.equal(code(() => ca.chat.send("두 번째")), "TOO_FAST");
  await sim.clock.advance(CHAT_SEND_INTERVAL_MS);
  assert.equal(code(() => ca.chat.send("세 번째")), null);
  assert.equal(ca.box.chats.length, 2);
});

test("일어나면 모닥불 채널에서 빠지고, 그 뒤로는 내용 없이 신호만 받음", async () => {
  const sim = new Sim(6);
  const a = sim.join("a");
  const b = sim.join("b");
  const ca = withChat(sim, a);
  const cb = withChat(sim, b);
  await sim.clock.advance(3_000);
  a.controller.claimBench("bench-1");
  b.controller.claimBench("bench-2");
  await sim.clock.advance(2_000);
  ca.chat.send("앉아 있을 때");
  await sim.clock.advance(500);
  assert.equal(cb.box.chats.at(-1)?.text, "앉아 있을 때");

  b.controller.standUp();
  await sim.clock.advance(2_000);
  assert.equal(campfireCount(sim), 1);
  ca.chat.send("일어난 뒤");
  await sim.clock.advance(500);
  assert.equal(cb.box.chats.length, 2);
  assert.deepEqual(cb.box.chats.at(-1), { id: "b-chat-2", userId: "a", text: null });
  assert.equal(code(() => cb.chat.send("나도")), "NO_BENCH");
});

test("받는 쪽 거르기: 벤치에 없는 사람, 나를 사칭, 같은 사람 연타는 버림", async () => {
  const sim = new Sim(8);
  const a = sim.join("a");
  const x = sim.join("x"); // 운동장에 서 있는 변조 클라이언트
  const ca = withChat(sim, a);
  await sim.clock.advance(3_000);
  a.controller.claimBench("bench-1");
  await sim.clock.advance(2_000);

  // x가 모닥불 채널에 직접 붙어서 보냄
  const raw = new FakeChannel(sim.serverFor("campfire:main"), "x-raw", x.net);
  raw.subscribe(() => {});
  await sim.clock.advance(500);
  const sendRaw = (payload: Record<string, unknown>) =>
    void raw.send({ type: "broadcast", event: "chat", payload });

  sendRaw({ userId: "x", text: "운동장에서 몰래" }); // x는 벤치에 없음
  sendRaw({ userId: "a", text: "a 사칭" }); // 나 자신 사칭
  sendRaw({ userId: "a" }); // 모양이 틀림
  x.controller.broadcast("chat_ping", { userId: "x" }); // 벤치에 없는 사람의 신호
  await sim.clock.advance(500);
  assert.equal(ca.box.chats.length, 0);

  // x가 벤치에 앉은 뒤에는 받되, 1.5초 안의 연타는 버림
  x.controller.claimBench("bench-2");
  await sim.clock.advance(2_000);
  for (let i = 0; i < 5; i++) sendRaw({ userId: "x", text: `연타 ${i}` });
  await sim.clock.advance(500);
  assert.deepEqual(
    ca.box.chats.map((c) => c.text),
    ["연타 0"],
  );
});

test("모닥불 채널이 끊기면 2초 뒤 다시 붙고, 다시 보낼 수 있음", async () => {
  const sim = new Sim(9);
  const a = sim.join("a");
  const b = sim.join("b");
  const ca = withChat(sim, a);
  const cb = withChat(sim, b);
  await sim.clock.advance(3_000);
  a.controller.claimBench("bench-1");
  b.controller.claimBench("bench-2");
  await sim.clock.advance(2_000);

  sim.netDown(b);
  await sim.clock.advance(3_000);
  sim.netUp(b);
  await sim.clock.advance(CAMPFIRE_RETRY_MS * 3 + 10_000);
  assert.equal(b.snap().connection, "ready");
  assert.equal(campfireCount(sim), 2);

  ca.chat.send("돌아왔어?");
  await sim.clock.advance(500);
  assert.equal(cb.box.chats.at(-1)?.text, "돌아왔어?");
  assert.equal(code(() => cb.chat.send("응")), null);
});

test("stop 후에는 아무것도 받지 않고 모닥불 채널에서도 빠짐", async () => {
  const sim = new Sim(10);
  const a = sim.join("a");
  const b = sim.join("b");
  const ca = withChat(sim, a);
  const cb = withChat(sim, b);
  await sim.clock.advance(3_000);
  a.controller.claimBench("bench-1");
  b.controller.claimBench("bench-2");
  await sim.clock.advance(2_000);
  cb.chat.stop();
  assert.equal(campfireCount(sim), 1);
  ca.chat.send("들려?");
  await sim.clock.advance(500);
  assert.equal(cb.box.chats.length, 0);
});

test("광장은 멀쩡하고 모닥불 채널만 끊겨도 2초 뒤 혼자 다시 붙음", async () => {
  const sim = new Sim(11);
  const a = sim.join("a");
  const b = sim.join("b");
  const ca = withChat(sim, a);
  const cb = withChat(sim, b);
  await sim.clock.advance(3_000);
  a.controller.claimBench("bench-1");
  b.controller.claimBench("bench-2");
  await sim.clock.advance(2_000);

  const bFire = [...sim.serverFor("campfire:main").channels].find((ch) => ch.key.startsWith("b-fire"))!;
  bFire.fail();
  assert.equal(campfireCount(sim), 1);
  assert.equal(code(() => cb.chat.send("지금은?")), "CHAT_CONNECTING");
  await sim.clock.advance(CAMPFIRE_RETRY_MS + 500);
  assert.equal(campfireCount(sim), 2);

  ca.chat.send("다시 들려?");
  await sim.clock.advance(500);
  assert.equal(cb.box.chats.at(-1)?.text, "다시 들려?");
});

test("앉은 직후 모닥불 채널에 붙는 중: 보내면 CHAT_CONNECTING, 남의 채팅은 신호로라도 받음, 붙으면 ready", async () => {
  const sim = new Sim(12);
  const a = sim.join("a");
  const b = sim.join("b");
  const ca = withChat(sim, a);
  const cb = withChat(sim, b);
  await sim.clock.advance(3_000);
  a.controller.claimBench("bench-1");
  await sim.clock.advance(2_000);
  assert.equal(ca.box.ready, true);

  // b가 네트워크가 느려 모닥불 채널 붙기가 늦어지는 상황
  b.controller.claimBench("bench-2");
  await sim.clock.advance(1_000);
  b.net.down = true;
  // 광장은 이미 b가 벤치에 앉은 상태, b의 모닥불 채널은 아직 붙는 중이 되도록 다시 열게 함
  const bFire = [...sim.serverFor("campfire:main").channels].find((ch) => ch.key.startsWith("b-fire"));
  bFire?.fail();
  assert.equal(cb.box.ready, false);
  assert.equal(code(() => cb.chat.send("나 왔어")), "CHAT_CONNECTING");

  // 2초 뒤 다시 여는 중 (네트워크가 느려 아직 SUBSCRIBED 전)
  await sim.clock.advance(CAMPFIRE_RETRY_MS + 100);
  ca.chat.send("어서 와");
  await sim.clock.advance(500);
  assert.deepEqual(cb.box.chats.at(-1), { id: "b-chat-1", userId: "a", text: null }, "붙는 중엔 신호로 받음");

  b.net.down = false;
  await sim.clock.advance(15_000);
  assert.equal(cb.box.ready, true);
  assert.equal(code(() => cb.chat.send("이제 됐다")), null);
});

test("쌓인 채팅이 가득 차도 내가 보낸 말풍선은 항상 들어감", async () => {
  const sim = new Sim(14);
  const a = sim.join("a");
  const ca = withChat(sim, a);
  // 벤치 8개: a는 bench-1, 나머지 7명은 bench-2~8
  const others = Array.from({ length: 7 }, (_, i) => {
    const c = sim.join(`s${i}`);
    return { c, chat: withChat(sim, c).chat, bench: `bench-${i + 2}` as const };
  });
  await sim.clock.advance(5_000);
  a.controller.claimBench("bench-1");
  for (const o of others) o.c.controller.claimBench(o.bench);
  await sim.clock.advance(3_000);
  for (let round = 0; ca.box.chats.length < MAX_PENDING_CHATS && round < 10; round++) {
    for (const o of others) o.chat.send(`채팅 ${round}`);
    await sim.clock.advance(CHAT_SEND_INTERVAL_MS + 100);
  }
  assert.equal(ca.box.chats.length, MAX_PENDING_CHATS);
  ca.chat.send("내 말");
  assert.equal(ca.box.chats.length, MAX_PENDING_CHATS + 1);
  assert.equal(ca.box.chats.at(-1)?.text, "내 말");
});
