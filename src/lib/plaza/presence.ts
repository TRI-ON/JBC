/**
 * 광장 Presence 판정 (순수 로직, React·Supabase 의존 없음).
 *
 * Presence는 서버가 자리·정원을 검증해 주지 않으므로, 모든 클라이언트가
 * **같은 접속자 목록으로 같은 결과**를 내는 결정적 규칙으로 정원·중복 탭·자리 충돌을 정한다.
 * 입력 순서와 무관하게 같은 결과가 나오도록 모든 동률은 문자열 비교로 끊는다
 * (localeCompare는 환경마다 결과가 다를 수 있어 쓰지 않음).
 */
import { SEATS, type Seat } from "@/constants/seats";
import type { PlazaStatus, PlazaUser } from "@/types/plaza";

/** 광장 최대 인원 (벤치에 앉은 사람 포함, 계정 기준) */
export const PLAZA_CAPACITY = 30;

/** Supabase Presence 한도: 클라이언트당 30초에 5회 (track + untrack 합산). 여유 1초를 둠 */
export const PRESENCE_BUDGET_WINDOW_MS = 31_000;
export const PRESENCE_BUDGET_LIMIT = 5;

const SEAT_BY_ID = new Map<string, Seat>(SEATS.map((s) => [s.id, s]));
const STATUSES: ReadonlySet<string> = new Set<PlazaStatus>([
  "study",
  "assignment",
  "rest",
]);

/** spawn 자리 번호순 (spawn-1, spawn-2, ..., spawn-30) */
const SPAWN_SEAT_IDS: ReadonlyArray<Seat["id"]> = SEATS.filter(
  (s) => s.type === "spawn",
)
  .map((s) => s.id)
  .sort((a, b) => seatNumber(a) - seatNumber(b));

function seatNumber(id: string): number {
  return Number(id.slice(id.lastIndexOf("-") + 1));
}

function cmpStr(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function isBenchSeat(seatId: string): boolean {
  return SEAT_BY_ID.get(seatId)?.type === "bench";
}

/**
 * Presence로 받은 값 하나를 PlazaUser로 검증. 모양이 틀리면 null (옛 버전·잘못된 클라이언트 무시).
 * presence_ref 같은 Supabase 내부 필드는 버린다.
 */
export function parsePlazaUser(value: unknown): PlazaUser | null {
  if (typeof value !== "object" || value === null) return null;
  const v = value as Record<string, unknown>;
  const isNum = (n: unknown): n is number =>
    typeof n === "number" && Number.isFinite(n);
  if (
    typeof v.userId !== "string" ||
    v.userId === "" ||
    typeof v.nickname !== "string" ||
    !(v.department === null || typeof v.department === "string") ||
    typeof v.seatId !== "string" ||
    !SEAT_BY_ID.has(v.seatId) ||
    !(v.status === null || (typeof v.status === "string" && STATUSES.has(v.status))) ||
    !isNum(v.joinedAt) ||
    !isNum(v.seatedAt) ||
    typeof v.tabId !== "string" ||
    v.tabId === ""
  ) {
    return null;
  }
  return {
    userId: v.userId,
    nickname: v.nickname,
    department: v.department as string | null,
    seatId: v.seatId as Seat["id"],
    status: v.status as PlazaStatus | null,
    joinedAt: v.joinedAt,
    seatedAt: v.seatedAt,
    tabId: v.tabId,
  };
}

/** channel.presenceState()의 { key: [meta...] }를 검증된 PlazaUser 목록으로 펼침 */
export function flattenPresenceState(
  state: Record<string, ReadonlyArray<unknown>>,
): PlazaUser[] {
  const out: PlazaUser[] = [];
  for (const metas of Object.values(state)) {
    for (const meta of metas) {
      const user = parsePlazaUser(meta);
      if (user) out.push(user);
    }
  }
  return out;
}

export interface PlazaResolution {
  /**
   * 화면에 그릴 사람 (정원 안, 계정당 탭 1개).
   * 자리 충돌에서 진 사람은 곧 옮겨 갈 자리(seatForLoser)에 미리 그려서 목록에서 사라지지 않게 함
   */
  users: PlazaUser[];
  /** 정원 안에 든 계정 수 (화면의 N / 30) */
  admittedCount: number;
  /** 같은 계정의 더 새 탭에 밀린 탭 */
  replacedTabIds: string[];
  /** 정원(30명) 밖으로 밀린 계정 */
  overCapacityUserIds: string[];
  /** 자리 충돌에서 진 계정 (seatLosers와 같은 순서) */
  seatLoserUserIds: string[];
  /** 자리 충돌에서 진 사람의 실제 Presence 값 (seatId는 빼앗긴 자리). seatedAt → userId 순 */
  seatLosers: PlazaUser[];
  /** 진 사람 → 옮겨 갈 spawn 자리 (seatForLoser로 조회) */
  loserSeats: Readonly<Record<string, Seat["id"]>>;
}

/**
 * 접속자 목록 → 화면에 그릴 결과.
 * 1. 같은 userId는 가장 새 탭(joinedAt 큰 쪽, 같으면 tabId 큰 쪽)만 유지 → 나머지 replacedTabIds
 * 2. 정원: 계정의 가장 이른 joinedAt 순(동률은 userId)으로 capacity명 → 나머지 overCapacityUserIds
 * 3. 자리 충돌: seatedAt 빠른 쪽(동률은 userId)이 자리 소유 → 진 사람은 seatLosers
 */
export function resolvePlaza(
  raw: ReadonlyArray<PlazaUser>,
  capacity: number = PLAZA_CAPACITY,
): PlazaResolution {
  // 1. 계정별 가장 새 탭 + 계정의 가장 이른 접속 시각
  const latestTab = new Map<string, PlazaUser>();
  const earliestJoin = new Map<string, number>();
  for (const u of raw) {
    const cur = latestTab.get(u.userId);
    if (
      !cur ||
      u.joinedAt > cur.joinedAt ||
      (u.joinedAt === cur.joinedAt && cmpStr(u.tabId, cur.tabId) > 0)
    ) {
      latestTab.set(u.userId, u);
    }
    const e = earliestJoin.get(u.userId);
    if (e === undefined || u.joinedAt < e) earliestJoin.set(u.userId, u.joinedAt);
  }
  const replacedTabIds = raw
    .filter((u) => latestTab.get(u.userId)?.tabId !== u.tabId)
    .map((u) => u.tabId)
    .sort(cmpStr);

  // 2. 정원: 먼저 들어온 계정부터 (새로고침해도 옛 탭이 남아 있는 동안은 순번 유지)
  const ranked = [...latestTab.values()].sort(
    (a, b) =>
      earliestJoin.get(a.userId)! - earliestJoin.get(b.userId)! ||
      cmpStr(a.userId, b.userId),
  );
  const admitted = ranked.slice(0, Math.max(0, capacity));
  const overCapacityUserIds = ranked.slice(admitted.length).map((u) => u.userId);

  // 3. 자리 충돌: 자리마다 가장 먼저 앉은 사람이 소유
  const bySeatedOrder = [...admitted].sort(
    (a, b) => a.seatedAt - b.seatedAt || cmpStr(a.userId, b.userId),
  );
  const owner = new Map<string, PlazaUser>();
  const seatLosers: PlazaUser[] = [];
  for (const u of bySeatedOrder) {
    if (owner.has(u.seatId)) seatLosers.push(u);
    else owner.set(u.seatId, u);
  }

  // 진 사람끼리 겹치지 않게: 빈 spawn을 번호순으로 놓고 진 사람 순번대로 배정.
  // (각자 랜덤으로 다시 고르면 진 사람끼리 또 겹쳐서 수렴하지 않음)
  // 정원 ≤ spawn 수(30)이므로 진 사람 수 ≤ 빈 spawn 수가 항상 성립
  const freeSpawns = SPAWN_SEAT_IDS.filter((id) => !owner.has(id));
  const loserSeats: Record<string, Seat["id"]> = {};
  seatLosers.forEach((u, i) => {
    const seatId = freeSpawns[i];
    if (seatId) loserSeats[u.userId] = seatId;
  });

  // 빈 spawn이 모자라면(정원 > spawn 수로 설정을 바꾼 경우) 목록에서 빠지지 않도록 원래 자리에 겹쳐 그림
  const rank = new Map(admitted.map((u, i) => [u.userId, i]));
  const users = admitted
    .map((u) =>
      owner.get(u.seatId) === u || !loserSeats[u.userId]
        ? u
        : { ...u, seatId: loserSeats[u.userId] },
    )
    .sort((a, b) => rank.get(a.userId)! - rank.get(b.userId)!);

  return {
    users,
    admittedCount: admitted.length,
    replacedTabIds,
    overCapacityUserIds,
    seatLoserUserIds: seatLosers.map((u) => u.userId),
    seatLosers,
    loserSeats,
  };
}

/** 자리 충돌에서 진 사람이 옮겨 갈 spawn 자리 (진 사람이 아니면 null) */
export function seatForLoser(
  resolution: PlazaResolution,
  userId: string,
): Seat["id"] | null {
  return resolution.loserSeats[userId] ?? null;
}

/** 입장용: 다른 사람이 차지하지 않은 spawn 자리 중 랜덤 (없으면 null) */
export function pickRandomFreeSeat(
  users: ReadonlyArray<PlazaUser>,
  selfId: string,
  rng: () => number = Math.random,
): Seat["id"] | null {
  const taken = new Set(
    users.filter((u) => u.userId !== selfId).map((u) => u.seatId),
  );
  const free = SPAWN_SEAT_IDS.filter((id) => !taken.has(id));
  if (free.length === 0) return null;
  const i = Math.min(free.length - 1, Math.floor(rng() * free.length));
  return free[i];
}

/** Presence track 횟수 예산: windowMs 안에서 limit회까지 */
export class PresenceBudget {
  private stamps: number[] = [];

  constructor(
    private readonly limit: number = PRESENCE_BUDGET_LIMIT,
    private readonly windowMs: number = PRESENCE_BUDGET_WINDOW_MS,
  ) {}

  private prune(now: number) {
    while (this.stamps.length > 0 && now - this.stamps[0] >= this.windowMs) {
      this.stamps.shift();
    }
  }

  /** 지금 1회 쓸 수 있으면 기록하고 true */
  consume(now: number): boolean {
    this.prune(now);
    if (this.stamps.length >= this.limit) return false;
    this.stamps.push(now);
    return true;
  }

  remaining(now: number): number {
    this.prune(now);
    return this.limit - this.stamps.length;
  }

  /** 다음 1회를 쓸 수 있을 때까지 남은 시간 (지금 가능하면 0) */
  msUntilSlot(now: number): number {
    this.prune(now);
    if (this.stamps.length < this.limit) return 0;
    return this.stamps[0] + this.windowMs - now;
  }
}
