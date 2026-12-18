# JBU Campfire (중부대 캠퍼스 광장 & 팀플 매칭)

중부대학교 학생들이 로그인 후 서버(광장)에 입장해 캐릭터로 움직이며 이모지 상태로 소통하고, 중앙 모닥불 그룹 채팅과 `[팀원 모집합니다]` 전체 공지를 거쳐 팀플 서버로 이동할 수 있는 웹 커뮤니티입니다.

## 핵심 기능
- **메인 광장(서버 선택 & 스폰):** 로그인 후 서버를 선택하면 내 캐릭터가 등장하고 접속자 위치가 실시간 동기화됩니다.
- **이모지 전용 대화:** 자유 채팅 대신 하단 바의 정해진 이모지/상태 버튼으로만 표현합니다.
- **모닥불 그룹 채팅:** 중앙 모닥불 좌석(또는 반경)에 앉은 인원끼리만 대화가 가능합니다.
- **팀원 모집 공지 & 확정:** `[팀원 모집합니다]`에서 팀 이름·프로젝트·모집 인원을 입력해 전체 공지로 띄우고, 인원이 차서 확정하면 팀플 서버(`/team/[roomId]`)로 이동해 자유 대화를 진행합니다.

## 역할 분담
- **프론트 (박민지):** 배경 레이어, 캐릭터 스프라이트 8장(`char_01.png` ~ `char_08.png`), 이모지/UI 에셋
- **백엔드 (양다영):** 메인 화면(서버 선택, 이동·충돌·Y소팅, 이모지 브로드캐스트, 모닥불 채팅, 전체 공지 수신)
- **백엔드 (권지윤):** 서브 화면(로그인/온보딩, 모집 등록·확정, 팀플 서버 `/team/[roomId]`, DB 스키마 & RLS)

## 기술 스택
| 분류 | 스택 | 선택 이유 |
| :--- | :--- | :--- |
| Language | TypeScript | 프론트·백·실시간 이벤트 타입을 통일해 오타와 충돌 방지 |
| Front + Back | Next.js (App Router, Route Handlers / Server Actions) | 웹에서 바로 접속 가능하고 모집 확정·권한 검증 등 서버 로직 처리 |
| 2D Rendering | HTML5 Canvas / Phaser 3 (Tailwind CSS) | 픽셀 배경 위 캐릭터 이동, 충돌 판정, Y소팅, 모달·이모지 바 구현 |
| Auth & Database | Supabase (Auth, PostgreSQL, RLS) | 로그인·세션 관리, 모집 공지·팀플 채팅 저장 및 행 단위 접근 제어 |
| Realtime | Supabase Realtime (Presence, Broadcast, Postgres Changes) | 별도 소켓 서버 없이 접속자 동기화, 모닥불/팀플 채팅, 전체 공지 전파 |
| Deploy & VCS | GitHub Organization + Vercel | 팀 공용 레포·PR 관리 및 무중단 웹 배포 |

## 로컬 실행
```bash
npm install
cp .env.example .env.local
npm run dev