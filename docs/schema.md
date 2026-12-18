# DB & Realtime 명세

## 에셋 네이밍 규칙
- 캐릭터 스프라이트 (`public/sprites/chars/`):
  - `char_stand_front.png`, `char_sit_front.png`, `char_sit_back.png`
- 확장 초안(8방향 전환 시):
  - 서 있기: `char_stand_front.png`, `char_stand_back.png`, `char_stand_left.png`, `char_stand_right.png`
  - 앉아 있기: `char_sit_front.png`, `char_sit_back.png`, `char_sit_left.png`, `char_sit_right.png`
- 배경/레이어: `public/sprites/bg/ground.png`, `public/sprites/bg/props_overlay.png`

## 테이블 명세 (PostgreSQL + RLS)
1. `profiles`
  - `id` (uuid, PK, `auth.users` 참조)
  - `username` (text, nullable, 로그인 아이디 매핑용)
  - `nickname` (text)
  - `department` (text, nullable, 학과 표기 통일 권장)
  - `avatar_key` (text, 기본값 `default_char`)
  - `created_at` (timestamptz)
  - RLS: 인증 유저 조회 허용, 수정은 본인 행만 허용 (`auth.uid() = id`)
2. `recruit_posts`
  - `id` (uuid, PK)
  - `author_id` (uuid, FK -> `profiles.id`)
  - `team_name` (text)
  - `project_title` (text)
  - `capacity` (int)
  - `status` (text: `open` | `confirmed` | `closed`)
  - `room_id` (uuid, nullable, FK -> `team_rooms.id`)
  - `created_at` (timestamptz)
3. `recruit_members`
  - `post_id` (uuid, FK -> `recruit_posts.id`)
  - `user_id` (uuid, FK -> `profiles.id`)
  - `joined_at` (timestamptz)
4. `team_rooms`
  - `id` (uuid, PK)
  - `title` (text)
  - `created_by` (uuid, FK -> `profiles.id`)
  - `created_at` (timestamptz)
5. `team_members`
  - `room_id` (uuid, FK -> `team_rooms.id`)
  - `user_id` (uuid, FK -> `profiles.id`)
  - `role` (text: `leader` | `member`)
6. `team_messages`
  - `id` (uuid, PK)
  - `room_id` (uuid, FK -> `team_rooms.id`)
  - `sender_id` (uuid, FK -> `profiles.id`)
  - `content` (text)
  - `created_at` (timestamptz)

## Realtime 채널 및 이벤트 정책

### 1. 메인 서버 접속·좌표·상태 (`server:{serverId}`)
- **Presence (8개 필드, 단일 타입 기준: `src/types/plaza.ts`의 `PlazaUser`):**
  - 화면 표시용: `userId`, `nickname`, `department` (`string | null`), `seatId`, `status` (`PlazaStatus | null`)
  - 중복 접속·정원 초과·벤치 충돌 처리용: `joinedAt` (`number`, ms, `Date.now()`), `seatedAt` (`number`, ms, `Date.now()`), `tabId` (`string`)
- 좌석은 고정 좌석(`seatId`) 기준으로 관리하므로 `x`, `y`, `pose`는 `seatId`로 대체합니다.
- **상태(`status`):** 입장 직후 `null`(상태 없음)로 시작하며 변경 전까지 유지됩니다.
  - 허용 코드: `study` | `assignment` | `rest` | `null`
- **Broadcast:** `move` (좌석 이동 시), `emoji` (선택적 감정표현)

### 2. 응원 (`cheer`) 이벤트 (광장 채널)
- 종류: **군고구마(`🍠`)** 단일 응원
- Payload:
  ```json
  {
    "targetUserId": "받는 사람 user_id",
    "senderNickname": "보낸 사람 닉네임",
    "senderDepartment": "보낸 사람 학과 (nullable)"
  }
  ```
- 보안/노출 정책:
  - 보낸 사람의 `userId`는 payload에 포함하지 않습니다.
  - **받는 사람 화면:** 학과가 있으면 `"<학과> <닉네임>님이 군고구마를 건넸어요 🍠"`, 없으면 `"<닉네임>님이 군고구마를 건넸어요 🍠"`
  - **보낸 사람 화면:** `"군고구마를 건넸어요 🍠"`
  - **그 외 접속자:** 미표시
  - 답례 기능은 별도 식별 키/토큰 설계 확정 후 구현합니다.

### 3. 모닥불 그룹 채팅 (`campfire:{serverId}`)
- **착석 조건:** 벤치 좌석(`seatId`)에 앉은 사용자만 채팅 송수신 가능
- **DB 저장 안 함:** 채팅 메시지는 DB에 저장하지 않고 Supabase Realtime Broadcast(`chat`)로만 송수신합니다.
- 해커톤 스코프 제한: 로그인한 사용자만 채널 입장, 글자 수 제한 및 도배 방지(쿨다운) 적용.

### 4. 모집 공지 및 팀플 서버
- 전체 팀 모집 공지: Postgres Changes on `recruit_posts` (`INSERT` / `UPDATE`)
- 팀플 서버 자유 채팅 (`team:{roomId}`): Broadcast `chat` + `team_messages` 저장