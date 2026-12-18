export type SeatFacing = "front" | "back";

interface SeatBase {
  /** 배경 이미지(ground.png) 가로 대비 % (0~100) */
  x: number;
  /** 배경 이미지(ground.png) 세로 대비 % (0~100) */
  y: number;
}

/** 모닥불 주변 벤치. front: 모닥불 위쪽 벤치, back: 아래쪽 벤치 */
export interface BenchSeat extends SeatBase {
  id: `bench-${number}`;
  type: "bench";
  facing: SeatFacing;
}

/** 벤치 주변 빈 땅에 서 있는 자리 */
export interface SpawnSeat extends SeatBase {
  id: `spawn-${number}`;
  type: "spawn";
}

export type Seat = BenchSeat | SpawnSeat;
export type SeatType = Seat["type"];

export const SEATS: Seat[] = [
  { id: "bench-1", x: 43.2, y: 58.3, type: "bench", facing: "front" },
  { id: "bench-2", x: 46.7, y: 57.1, type: "bench", facing: "front" },
  { id: "bench-3", x: 54.1, y: 57.1, type: "bench", facing: "front" },
  { id: "bench-4", x: 57.4, y: 58.4, type: "bench", facing: "front" },
  { id: "bench-5", x: 42.5, y: 60.7, type: "bench", facing: "back" },
  { id: "bench-6", x: 46.1, y: 62.8, type: "bench", facing: "back" },
  { id: "bench-7", x: 54.6, y: 63.1, type: "bench", facing: "back" },
  { id: "bench-8", x: 58.0, y: 60.7, type: "bench", facing: "back" },
  { id: "spawn-1", x: 65.5, y: 63.2, type: "spawn" },
  { id: "spawn-2", x: 61.4, y: 68.2, type: "spawn" },
  { id: "spawn-3", x: 54.4, y: 71.1, type: "spawn" },
  { id: "spawn-4", x: 46.4, y: 71.1, type: "spawn" },
  { id: "spawn-5", x: 39.4, y: 68.2, type: "spawn" },
  { id: "spawn-6", x: 35.4, y: 63.2, type: "spawn" },
  { id: "spawn-7", x: 35.4, y: 57.4, type: "spawn" },
  { id: "spawn-8", x: 39.4, y: 52.4, type: "spawn" },
  { id: "spawn-9", x: 46.4, y: 49.5, type: "spawn" },
  { id: "spawn-10", x: 54.4, y: 49.5, type: "spawn" },
  { id: "spawn-11", x: 61.4, y: 52.4, type: "spawn" },
  { id: "spawn-12", x: 65.5, y: 57.4, type: "spawn" },
  { id: "spawn-13", x: 72.7, y: 51.0, type: "spawn" },
  { id: "spawn-14", x: 75.4, y: 56.1, type: "spawn" },
  { id: "spawn-15", x: 76.0, y: 61.5, type: "spawn" },
  { id: "spawn-16", x: 74.4, y: 66.9, type: "spawn" },
  { id: "spawn-17", x: 70.7, y: 71.7, type: "spawn" },
  { id: "spawn-18", x: 65.3, y: 75.4, type: "spawn" },
  { id: "spawn-19", x: 58.6, y: 77.9, type: "spawn" },
  { id: "spawn-20", x: 51.1, y: 78.9, type: "spawn" },
  { id: "spawn-21", x: 43.6, y: 78.2, type: "spawn" },
  { id: "spawn-22", x: 36.7, y: 76.0, type: "spawn" },
  { id: "spawn-23", x: 31.0, y: 72.4, type: "spawn" },
  { id: "spawn-24", x: 26.9, y: 67.8, type: "spawn" },
  { id: "spawn-25", x: 24.9, y: 62.5, type: "spawn" },
  { id: "spawn-26", x: 25.1, y: 57.1, type: "spawn" },
  { id: "spawn-27", x: 76.1, y: 75.0, type: "spawn" },
  { id: "spawn-28", x: 59.1, y: 82.3, type: "spawn" },
  { id: "spawn-29", x: 41.7, y: 82.3, type: "spawn" },
  { id: "spawn-30", x: 24.7, y: 75.0, type: "spawn" },
];
