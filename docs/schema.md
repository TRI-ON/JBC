# DB & Realtime 명세 (초안)

## 에셋 네이밍 규칙
- 단일 캐릭터 스프라이트 8장 (상태·방향별):
  - 서 있기: `public/sprites/chars/char_stand_front.png`, `char_stand_back.png`, `char_stand_left.png`, `char_stand_right.png`
  - 앉아 있기: `public/sprites/chars/char_sit_front.png`, `char_sit_back.png`, `char_sit_left.png`, `char_sit_right.png`
- 배경/레이어: `public/sprites/bg/ground.png`, `public/sprites/bg/props_overlay.png`

## 테이블 초안 (PostgreSQL + RLS)
1. `profiles`
   - `id` (uuid, PK, auth.users 참조)
   - `nickname` (text)
   - `created_at` (timestamptz)
2. `recruit_posts`
   - `id` (uuid, PK)
   - `author_id` (uuid, FK -> profiles.id)
   - `team_name` (text)
   - `project_title` (text)
   - `capacity` (int)
   - `status` (text: `open` | `confirmed` | `closed`)
   - `room_id` (uuid, nullable, FK -> team_rooms.id)
   - `created_at` (timestamptz)
3. `recruit_members`
   - `post_id` (uuid, FK -> recruit_posts.id)
   - `user_id` (uuid, FK -> profiles.id)
   - `joined_at` (timestamptz)
4. `team_rooms`
   - `id` (uuid, PK)
   - `title` (text)
   - `created_by` (uuid, FK -> profiles.id)
   - `created_at` (timestamptz)
5. `team_members`
   - `room_id` (uuid, FK -> team_rooms.id)
   - `user_id` (uuid, FK -> profiles.id)
   - `role` (text: `leader` | `member`)
6. `team_messages`
   - `id` (uuid, PK)
   - `room_id` (uuid, FK -> team_rooms.id)
   - `sender_id` (uuid, FK -> profiles.id)
   - `content` (text)
   - `created_at` (timestamptz)

## Realtime 채널 규칙
- 메인 서버 접속/좌표·상태: `server:{serverId}` (Presence + Broadcast `move` [includes `pose`, `direction`, `seatId`], `emoji`)
- 모닥불 그룹 채팅: `campfire:{serverId}` (Broadcast `chat`)
- 전체 팀 모집 공지: Postgres Changes on `recruit_posts` (INSERT/UPDATE)
- 팀플 서버 자유 채팅: `team:{roomId}` (Broadcast `chat` + `team_messages` 저장)