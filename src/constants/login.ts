/** 로그인 화면 배경 (밤의 학교 정문) */
export const LOGIN_BACKGROUND = {
  src: "/sprites/bg/login-gate.webp",
  width: 1672,
  height: 941,
  alt: "",
} as const;

// ─────────────── 아래 숫자들은 화면 보면서 직접 조정 ───────────────

/** 배경 채도 (1 = 원본, 0 = 흑백) */
export const LOGIN_BG_SATURATION = 0.9;
/** 배경 밝기 (1 = 원본, 낮을수록 어두움) */
export const LOGIN_BG_BRIGHTNESS = 0.85;
/** 배경 위 어두운 막 투명도 (0 = 없음, 1 = 완전히 가림) */
export const LOGIN_BG_OVERLAY_OPACITY = 0.35;
/** 어두운 막 색 (남색) */
export const LOGIN_BG_OVERLAY_COLOR = "#0b1024";

/**
 * 큰 화면(lg 이상)에서 제목+카드 윗부분 위치. 탭을 바꿔도 윗부분은 고정, 회원가입은 아래로만 늘어남. 폰은 항상 정가운데
 *   윗부분 = max(위 최소 여백, min(로그인 가운데 위치, 화면 높이 - 회원가입 높이 - 아래 여백))
 *   → 평소엔 로그인 화면 중심이 CENTER_Y 지점에, 회원가입이 화면을 넘칠 때만 그만큼 위로 올림
 */
/** 로그인 화면 중심의 세로 위치 (%, 50 = 정가운데, 작을수록 위로) */
export const LOGIN_CARD_CENTER_Y_LG = 42;
/** 위쪽 최소 여백 (px). 화면이 낮아도 이보다 위로 붙지 않음 */
export const LOGIN_CARD_MIN_TOP_LG = 32;
/** 회원가입 아래 여백 (px). 회원가입 아래에 이만큼 남기도록 필요하면 카드를 위로 올림 */
export const LOGIN_SIGNUP_BOTTOM_GAP_LG = 72;
/**
 * 제목+카드 높이 (px, 헤드리스 브라우저로 잰 값, 오류 박스 없는 상태). 카드 내용이 바뀌면 다시 재서 고치기
 * - TALL: 높이 1000px 이상 화면 (크기 한 단계 키움)
 * - COMPACT: 높이 1000px 미만 노트북 (기본 크기)
 */
export const LOGIN_BLOCK_HEIGHT = { tall: 564, compact: 464 } as const;
export const SIGNUP_BLOCK_HEIGHT = { tall: 822, compact: 675 } as const;
/** 큰 화면(lg 이상)에서 카드 중심의 가로 위치 (%, 50 = 정가운데, 클수록 오른쪽). 위쪽 제목도 같이 움직임. 폰은 항상 정가운데 */
export const LOGIN_CARD_CENTER_X_LG = 60;

// ─────────────── 반복해서 쓰는 Tailwind 클래스 (전체 문자열이어야 Tailwind가 인식함) ───────────────
// 색은 globals.css의 --login-cream / --login-gold / --login-gold-deep 변수를 씀
// lg-tall: 접두사가 붙은 값 = 넓고(1024px 이상) 높은(1000px 이상) 화면에서 한 단계 키운 크기
// (폰, 높이 1000px 미만 노트북은 기본 크기. 기준은 globals.css의 @custom-variant lg-tall)

/** 크림·금색 그라데이션 (선택된 탭, 주 버튼) */
export const LOGIN_GOLD_GRADIENT =
  "bg-gradient-to-r from-(--login-cream) via-(--login-gold) to-(--login-gold-deep) text-[#2a1d0b]";

/** 크림·금색 글자 톤 (위쪽 제목) */
export const LOGIN_GOLD_TEXT = "text-(--login-gold)";

/** 유리 카드: 배경 45% 불투명(bg-…/45) + 강한 흐림(backdrop-blur-xl). 더 비치게 하려면 /45를 낮추고, 글씨가 안 읽히면 높이기 */
export const LOGIN_GLASS_CARD =
  "w-full max-w-md rounded-3xl border border-white/15 bg-[#0f1630]/45 p-6 shadow-2xl shadow-black/40 backdrop-blur-xl sm:p-8 lg-tall:max-w-lg lg-tall:p-10";

/** 입력창 모양 (알약 모양, 왼쪽 아이콘 자리 확보). login-input = 자동완성 색 고정용 (globals.css) */
const LOGIN_INPUT_SHAPE =
  "login-input w-full rounded-full border py-2.5 pl-11 text-sm outline-none transition placeholder:text-white/40 lg-tall:py-3.5 lg-tall:pl-13 lg-tall:text-base";

/** 입력창 (입력 가능) */
export const LOGIN_INPUT = `${LOGIN_INPUT_SHAPE} border-white/15 bg-white/10 text-(--login-cream) focus:border-(--login-gold)/70 focus:bg-white/15`;

/** 입력창 (읽기 전용, 흐리게) */
export const LOGIN_INPUT_READONLY = `${LOGIN_INPUT_SHAPE} cursor-default border-white/10 bg-white/5 text-white/55`;

/** 입력창 오른쪽 여백: 눈 버튼이 있을 때 / 없을 때 */
export const LOGIN_INPUT_PR_TRAILING = "pr-12 lg-tall:pr-14";
export const LOGIN_INPUT_PR_PLAIN = "pr-4 lg-tall:pr-5";
/** 오른쪽 고정 글자(suffix)가 있을 때 첫 화면용 여백. 실제 값은 suffix 너비를 재서 덮어씀 */
export const LOGIN_INPUT_PR_SUFFIX = "pr-32 lg-tall:pr-36";

/** 아이디 칸 오른쪽에 붙이는 학교 메일 주소 (보여주기만, 입력값·저장값에는 안 들어감) */
export const SCHOOL_EMAIL_SUFFIX = "@joongbu.ac.kr";

/** 입력칸 오른쪽 안쪽 고정 글자: 입력 글자와 같은 크기, placeholder처럼 흐리게 */
export const LOGIN_INPUT_SUFFIX =
  "flex items-center text-sm text-white/40 select-none lg-tall:text-base";

/** 학과 선택: 아직 안 골랐을 때(필수값 비어 있음 = :invalid) 글자를 placeholder처럼, 펼친 목록은 카드와 같은 남색 */
export const LOGIN_SELECT_EXTRA =
  "appearance-none pr-11 invalid:text-white/40 lg-tall:pr-13 [&_optgroup]:bg-[#0f1630] [&_optgroup]:text-white/60 [&_option]:bg-[#0f1630] [&_option]:text-white";

/** 입력창 라벨 */
export const LOGIN_LABEL =
  "mb-1.5 block pl-1 text-xs font-medium text-white/75 lg-tall:mb-2 lg-tall:text-sm";

/** 입력창 안 아이콘 색 */
export const LOGIN_ICON = "text-white/55";

/** 입력창 안 왼쪽·오른쪽 아이콘 위치 */
export const LOGIN_ICON_LEFT = "left-4 lg-tall:left-5";
export const LOGIN_ICON_RIGHT = "right-4 lg-tall:right-5";

/** 아이콘 크기 */
export const LOGIN_ICON_SIZE = "size-[18px] lg-tall:size-5";

/** 주 버튼 (높이·글자) */
export const LOGIN_PRIMARY_BUTTON =
  "py-3 text-sm lg-tall:py-4 lg-tall:text-base";

/** 로그인/회원가입 탭 (높이·글자) */
export const LOGIN_TAB = "py-2 text-sm lg-tall:py-2.5 lg-tall:text-base";

/** 안내·오류 박스와 설명 글자 */
export const LOGIN_BODY_TEXT = "text-sm lg-tall:text-base";

// ─────────────── 입력 규칙 & 칸별 오류 표시 ───────────────

/** 입력 규칙 (input의 minLength/maxLength와 제출 시 검사에 같이 씀) */
export const PASSWORD_MIN_LENGTH = 6;
export const NICKNAME_MAX_LENGTH = 20;

/** 틀린 칸 테두리: aria-invalid="true"인 칸에만 적용 (입력창·학과 선택 공통) */
export const LOGIN_INPUT_INVALID =
  "aria-invalid:border-rose-300/70 aria-invalid:focus:border-rose-300/90";

/** 틀린 칸 바로 아래 작은 문구 */
export const LOGIN_FIELD_ERROR =
  "mt-1.5 pl-1 text-xs text-rose-300 lg-tall:mt-2 lg-tall:text-sm";

/** 칸 바로 아래 흐린 안내 문구 (회원가입 아이디 규칙, 학과 안내) */
export const LOGIN_FIELD_HINT =
  "mt-1.5 pl-1 text-xs leading-relaxed text-white/50 lg-tall:mt-2 lg-tall:text-sm";
