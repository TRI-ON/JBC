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

#### Presence 구현 규칙 (`src/lib/plaza/presence.ts`, `presenceController.ts`, `src/hooks/usePlazaPresence.ts`)
- 서버 ID는 `main` 하나(채널 `server:main`), 정원 **30명**(계정 기준, 벤치 착석자 포함). Presence key는 탭마다 새로 만드는 `tabId`.
- Presence는 서버가 자리·정원을 검증하지 않으므로, 모든 클라이언트가 같은 목록으로 같은 결과를 내는 규칙(`resolvePlaza`)으로 판정합니다. 동률은 문자열 비교로 끊습니다.
  1. **중복 접속:** 같은 `userId`는 가장 새 탭(`joinedAt` 큰 쪽, 같으면 `tabId` 큰 쪽)만 유지. 밀린 탭은 "다른 곳에서 접속했어요" 화면으로 종료. 새 탭은 옛 탭의 자리·상태를 이어받습니다.
  2. **정원:** 계정의 가장 이른 `joinedAt` 순(동률은 `userId`)으로 30명. 밖으로 밀린 사람은 채널을 닫아 즉시 퇴장하고 "가득 찼어요" 화면에서 5~8초마다 자동 재시도(대기열 없음).
  3. **자리 충돌:** `seatedAt`이 빠른 쪽(동률은 `userId`)이 자리 소유. 진 사람들은 빈 `spawn` 자리를 번호순으로 하나씩 배정받고(진 사람끼리 겹치지 않게), 다른 화면에도 그 자리에 미리 그려집니다. 진 사람은 **80~400ms 뒤** 최신 목록으로 다시 확인하고 옮깁니다(즉시 옮기면 낡은 목록 때문에 연쇄 충돌이 남).
- **입장:** 구독 후 첫 `sync`에서 빈 운동장 자리를 랜덤으로 골라 `track`. 빈 광장은 `sync`가 안 올 수 있어 1.5초 뒤 fallback으로 입장. 상태는 `null`로 시작.
- **벤치:** 이미 찬 벤치를 누르면 거절(`SEAT_TAKEN`). 동시에 누르면 위 자리 충돌 규칙으로 한 명만 앉고, 진 사람에겐 "방금 다른 분이 먼저 앉았어요" 안내.
- **Presence 한도:** Supabase는 **클라이언트당 30초에 5회**(`track` + `untrack` 합산)까지 허용하고, 넘기면 채널이 닫힙니다(`ClientPresenceRateLimitReached`). 그래서 모든 `track`은 31초 5회 예산을 거치고, 예산이 없으면 최신 값 하나로 합쳐 나중에 보냅니다. 상태·벤치 버튼은 남은 예산이 2 이하면 "조금만 천천히 눌러 주세요"로 거절합니다(충돌 정리용 2회 예약).
- **끊김:** 채널이 끊기면(`CHANNEL_ERROR` / `TIMED_OUT` / `CLOSED`) 화면에 "다시 연결 중…"만 표시하고 1, 2, 3, 3초 뒤 최대 4번 새 채널로 재접속합니다. 같은 탭 ID·자리·상태로 다시 `track`합니다. 4번 모두 실패하면 "연결 끊김" 화면, 30초 이상 붙어 있으면 횟수 초기화. 한도 초과로 닫힌 경우는 재시도하지 않습니다. 오류 상태에서 `online` 이벤트나 화면 복귀가 오면 다시 접속합니다.
- **새로고침:** 새로고침하면 옛 탭이 바로 퇴장해서 Presence로는 이어받을 자리가 없습니다. 그래서 탭마다 마지막 자리·상태를 `sessionStorage`(`plaza:{serverId}:seat`)에 저장해 두고, 10분 안에 같은 계정으로 돌아왔고 그 자리가 비어 있으면 같은 자리·상태로 입장합니다. 그 사이 다른 사람이 앉았으면 빈 자리로 갑니다.
- **끊김 중 화면:** 재접속하는 동안에는 마지막으로 받은 목록을 그대로 보여 줍니다(캐릭터가 사라졌다 나타나지 않게). 다른 사람 화면에서도 서버가 끊김을 알아채기 전까지는 캐릭터가 남아 있고, 그 안에 돌아오면 같은 자리로 이어집니다.
- **입장 확인:** 입장·재접속 `track` 뒤 10초 안에 내 탭이 목록에 안 보이면 끊긴 것으로 보고 재접속합니다.
- 참고 한도: Presence 초당 메시지 Free 20 / Pro 50, 동시 연결 Free 200 / Pro 500.
- 악의적인 클라이언트(값 조작)는 막지 못합니다(해커톤 범위로 합의).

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
- 구현 (`src/lib/plaza/cheer.ts`):
  - 광장 채널 `server:main`의 Broadcast 이벤트 `cheer` 사용
  - 받을 때 `targetUserId`가 내 id인 것만 표시, 형식이 맞지 않으면 무시
  - 광장에 없는 사람이나 나 자신에게는 보낼 수 없음
  - 같은 사람에게 다시 보내기는 30초 쿨다운 (화면과 `PlazaCheerController.send()` 양쪽에서 확인, 어기면 `TOO_FAST`)
  - 아직 표시하지 않은 응원은 최대 20개까지만 보관
  - 받는 쪽에서도 거름: 같은 이름(학과+닉네임)에게서 온 응원은 25초에 1번(전송 지연 여유 5초), 전체는 10초에 15개까지만 표시
  - 알려진 한계: Broadcast는 서버가 내용을 확인하지 않아서, 클라이언트를 변조하면 닉네임·학과를 바꿔 보낼 수 있음. 막으려면 서버(DB 저장 또는 Edge Function)를 거쳐야 해서 지금 범위에서는 받는 쪽 제한만 둠

### 3. 모닥불 그룹 채팅 (`campfire:{serverId}`)
- **착석 조건:** 벤치 좌석(`seatId`)에 앉은 사용자만 채팅 송수신 가능
- **DB 저장 안 함:** 채팅 메시지는 DB에 저장하지 않고 Supabase Realtime Broadcast(`chat`)로만 송수신합니다.
- 해커톤 스코프 제한: 로그인한 사용자만 채널 입장, 글자 수 제한 및 도배 방지(쿨다운) 적용.
- 구현 (`src/lib/plaza/chat.ts`):
  - **내용:** `campfire:main`의 Broadcast `chat` (`{ userId, text }`). 벤치에 앉으면 이 채널에 붙고 일어나면 뗍니다. 운동장 사람 브라우저에는 내용이 가지 않습니다.
  - **신호:** 광장 채널 `server:main`의 Broadcast `chat_ping` (`{ userId }`). 운동장 사람은 이걸로 "누가 말하는 중"만 받습니다(`text: null`, 화면에는 "💬 …").
  - 화면 연결: `chats: { id, userId, text: string | null }[]` / `sendChat(text)` / `chatShown(id)` / `canChat` (`usePlazaPresence`). `id`는 받는 쪽에서 붙입니다. `canChat`은 모닥불 채널에 붙어 지금 보낼 수 있는지(전송 버튼 활성화용)입니다.
  - 벤치에 앉은 직후 모닥불 채널에 붙는 동안에는 남의 채팅을 신호(`text: null`)로 받습니다.
  - 내가 보낸 채팅은 Broadcast가 나에게 돌아오지 않으므로(`self: false`) 보내는 순간 `chats`에 바로 넣습니다.
  - 보내기: 벤치에 앉아 있을 때만, 공백 정리 후 50자까지, 2초에 1번. 어기면 `NO_BENCH` / `EMPTY` / `TOO_FAST`, 모닥불 채널에 아직 붙는 중이면 `CHAT_CONNECTING`, 광장 입장 전이면 `NOT_READY`.
  - 받기: 보낸 사람이 지금 Presence에서 벤치에 앉아 있을 때만, 나 자신 이름으로 온 것은 무시, 50자 넘으면 자름, 같은 사람은 1.5초에 1번, 표시 안 된 채팅은 최대 30개(내가 보낸 것은 개수와 상관없이 항상 표시).
  - 방금 앉은 사람의 첫 채팅은 앉은 정보가 다른 사람에게 퍼지기 전에 도착하면 버려질 수 있습니다(수백 ms 안쪽).
  - 모닥불 채널이 끊기면 2초 뒤 다시 붙습니다(최대 5번, 붙으면 초기화).
  - 50자·2초·말풍선 5초는 `src/constants/plaza.ts`(`CHAT_MAX_LENGTH`, `CHAT_SEND_INTERVAL_MS`, `CHAT_BUBBLE_MS`)에 있습니다.
  - 화면(`PlazaScene`): 빈 벤치의 "앉기" 버튼 → `claimBench`, 앉아 있으면 상태 버튼 위에 입력창과 "일어나기"(`standUp`). 보내기가 실패하면 입력창 글은 그대로 두고 `page.tsx`가 토스트로 이유를 보여 줍니다. 말풍선은 한 사람당 최신 1개만 5초 동안 보여 주고 `chatShown(id)`를 부릅니다(같은 사람의 이전 채팅은 바로 `chatShown`).

### 4. 모집 공지 및 팀플 서버
- 전체 팀 모집 공지: Postgres Changes on `recruit_posts` (`INSERT` / `UPDATE`)
- 팀플 서버 자유 채팅 (`team:{roomId}`): Broadcast `chat` + `team_messages` 저장