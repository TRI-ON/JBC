"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, InputHTMLAttributes, ReactNode } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import {
  normalizeUsername,
  usernameToInternalEmail,
  validateUsername,
} from "@/lib/auth/username";
import { DEPARTMENT_GROUPS } from "@/constants/departments";
import {
  LOGIN_BACKGROUND,
  LOGIN_BG_BRIGHTNESS,
  LOGIN_BG_OVERLAY_COLOR,
  LOGIN_BG_OVERLAY_OPACITY,
  LOGIN_BG_SATURATION,
  LOGIN_GLASS_CARD,
  LOGIN_GOLD_GRADIENT,
  LOGIN_GOLD_TEXT,
  LOGIN_ICON,
  LOGIN_INPUT,
  LOGIN_INPUT_READONLY,
  LOGIN_LABEL,
  LOGIN_SELECT_EXTRA,
  LOGIN_FIELD_ERROR,
  LOGIN_FIELD_HINT,
  LOGIN_INPUT_INVALID,
  NICKNAME_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  LOGIN_BODY_TEXT,
  LOGIN_CARD_CENTER_X_LG,
  LOGIN_CARD_CENTER_Y_LG,
  LOGIN_BLOCK_HEIGHT,
  LOGIN_CARD_MIN_TOP_LG,
  LOGIN_SIGNUP_BOTTOM_GAP_LG,
  SIGNUP_BLOCK_HEIGHT,
  LOGIN_ICON_LEFT,
  LOGIN_ICON_RIGHT,
  LOGIN_ICON_SIZE,
  LOGIN_INPUT_PR_PLAIN,
  LOGIN_INPUT_PR_SUFFIX,
  LOGIN_INPUT_PR_TRAILING,
  LOGIN_INPUT_SUFFIX,
  SCHOOL_EMAIL_SUFFIX,
  LOGIN_PRIMARY_BUTTON,
  LOGIN_TAB,
} from "@/constants/login";

type Mode = "login" | "signup";

const DEFAULT_AVATAR_KEY = "default_char";

const NETWORK_ERROR_TEXT = "연결이 불안정해요. 잠시 뒤 다시 시도해 주세요.";

/** 브라우저별 fetch 실패 문구 (Chrome / Firefox / Safari / Node) */
const FETCH_FAILURE_PATTERN = /Failed to fetch|NetworkError|Load failed|fetch failed/i;

/**
 * 서버에 닿지 못한 오류인지 (오류 박스에 "Failed to fetch" 같은 영어 대신 안내 문구를 띄우기 위함)
 * - Auth: 연결 실패·서버 다운(5xx)은 AuthRetryableFetchError로 옴
 * - DB(postgrest): 연결 실패는 throw 없이 { message: "TypeError: Failed to fetch" } 객체로 옴
 * - 그 외 fetch가 직접 던진 TypeError
 */
function isNetworkError(err: unknown): boolean {
  if (isAuthRetryableFetchError(err)) return true;
  if (typeof err !== "object" || err === null) return false;
  const message = (err as { message?: unknown }).message;
  return typeof message === "string" && FETCH_FAILURE_PATTERN.test(message);
}

const RATE_LIMIT_ERROR_TEXT = "잠시 사람이 몰렸어요. 조금 뒤 다시 시도해 주세요.";

/** Auth 요청 한도 초과인지 (status 429, 또는 code에 rate_limit 포함: over_request_rate_limit 등) */
function isRateLimitError(err: { status?: number; code?: string }): boolean {
  return err.status === 429 || (err.code?.includes("rate_limit") ?? false);
}

function extractUsernameFromEmail(email?: string | null): string | null {
  if (!email) return null;
  const atIndex = email.indexOf("@");
  if (atIndex <= 0) return null;
  return normalizeUsername(email.slice(0, atIndex));
}

function hasCompleteProfile(
  profile:
    | {
        nickname?: string | null;
        username?: string | null;
        department?: string | null;
      }
    | null
    | undefined
): boolean {
  return Boolean(
    profile?.nickname?.trim() &&
      profile?.username?.trim() &&
      profile?.department?.trim()
  );
}

// ─────────────── 아이콘 (인라인 SVG, 글자색을 따라감) ───────────────

const ICON_PROPS = {
  width: 18,
  height: 18,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
  className: LOGIN_ICON_SIZE,
} as const;

function UserIcon() {
  return (
    <svg {...ICON_PROPS}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg {...ICON_PROPS}>
      <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

function GradCapIcon() {
  return (
    <svg {...ICON_PROPS}>
      <path d="M2 9l10-5 10 5-10 5-10-5z" />
      <path d="M6 11v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5" />
      <path d="M22 9v6" />
    </svg>
  );
}

function EyeIcon() {
  return (
    <svg {...ICON_PROPS}>
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg {...ICON_PROPS}>
      <path d="M10.6 5.1A10.4 10.4 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-3 3.9" />
      <path d="M6.6 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7a10 10 0 0 0 5.4-1.6" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
      <path d="M3 3l18 18" />
    </svg>
  );
}

function ChevronDownIcon() {
  return (
    <svg {...ICON_PROPS}>
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

function ChevronRightIcon() {
  return (
    <svg {...ICON_PROPS}>
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

// ─────────────── 제출 시 칸별 검사 (브라우저 기본 말풍선 대신) ───────────────
// input에 걸린 규칙(required, minLength, maxLength)을 그대로 검사해 틀린 칸 아래에 문구로 보여줌

/** [입력칸 id, 틀렸을 때 문구 (맞으면 null)] */
type FieldCheck = readonly [id: string, message: string | null];
type FieldErrors = Partial<Record<string, string>>;

/** 아이디 형식 안내 (회원가입 칸 아래 안내 문구와 형식 오류 문구에 같이 씀). 규칙 자체는 validateUsername */
const USERNAME_RULE_TEXT = "영문 소문자·숫자·_ 3~20자";

function checkUsername(value: string): string | null {
  if (!value) return "아이디를 입력해 주세요";
  // 형식 규칙은 lib/auth/username.ts의 validateUsername 그대로 사용 (긴 문구 대신 짧은 문구로 표시)
  if (validateUsername(value)) return `${USERNAME_RULE_TEXT}로 입력해 주세요`;
  return null;
}

function checkPassword(value: string): string | null {
  if (!value) return "비밀번호를 입력해 주세요";
  if (value.length < PASSWORD_MIN_LENGTH) {
    return `비밀번호는 ${PASSWORD_MIN_LENGTH}자 이상 입력해 주세요`;
  }
  return null;
}

function checkNickname(value: string): string | null {
  if (!value) return "닉네임을 입력해 주세요";
  if (value.length > NICKNAME_MAX_LENGTH) {
    return `닉네임은 ${NICKNAME_MAX_LENGTH}자 이하로 입력해 주세요`;
  }
  return null;
}

function checkDepartment(value: string): string | null {
  return value ? null : "학과를 선택해 주세요";
}

// ─────────────── 입력창 ───────────────

interface PillInputProps extends InputHTMLAttributes<HTMLInputElement> {
  id: string;
  label: string;
  icon: ReactNode;
  /** 오른쪽 끝에 붙는 요소 (예: 비밀번호 보기 버튼) */
  trailing?: ReactNode;
  /** 제출 시 검사에서 틀렸을 때 칸 아래에 보여줄 문구 */
  error?: string;
  /** 칸 아래 흐린 안내 문구 (오류 문구가 떠 있을 때는 숨김) */
  hint?: string;
  /** 입력칸 오른쪽 안쪽에 붙는 흐린 고정 글자 (예: "@joongbu.ac.kr"). 입력값에는 들어가지 않음 */
  suffix?: string;
}

/** suffix와 입력 글자 사이 최소 간격 (px) */
const SUFFIX_GAP_PX = 6;

/**
 * suffix 왼쪽 끝 ~ 입력칸 오른쪽 끝 거리를 재서 입력칸 오른쪽 안쪽 여백으로 씀.
 * 화면 폭·글자 크기(lg-tall)가 바뀌어도 다시 재므로 입력 글자가 suffix와 겹치지 않음 (길면 칸 안에서 스크롤)
 */
function useSuffixPadding() {
  const suffixRef = useRef<HTMLSpanElement>(null);
  const [paddingRight, setPaddingRight] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = suffixRef.current;
    const box = el?.parentElement;
    if (!el || !box) return;
    // ResizeObserver는 observe 직후 한 번 호출되므로 첫 측정도 여기서 됨
    const observer = new ResizeObserver(() => {
      setPaddingRight(box.clientWidth - el.offsetLeft + SUFFIX_GAP_PX);
    });
    observer.observe(el);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);
  return { suffixRef, paddingRight };
}

/** 칸 바로 아래 오류 문구 (화면 낭독기가 칸과 연결해 읽도록 id를 붙임) */
function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={`${id}-error`} className={LOGIN_FIELD_ERROR}>
      {message}
    </p>
  );
}

function PillInput({
  id,
  label,
  icon,
  trailing,
  error,
  hint,
  suffix,
  ...inputProps
}: PillInputProps) {
  const showHint = hint && !error;
  const { suffixRef, paddingRight } = useSuffixPadding();
  return (
    <div>
      <label htmlFor={id} className={LOGIN_LABEL}>
        {label}
      </label>
      <div className="relative">
        <span
          className={`pointer-events-none absolute inset-y-0 ${LOGIN_ICON_LEFT} flex items-center ${LOGIN_ICON}`}
        >
          {icon}
        </span>
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={
            error ? `${id}-error` : showHint ? `${id}-hint` : undefined
          }
          className={`${
            inputProps.readOnly ? LOGIN_INPUT_READONLY : LOGIN_INPUT
          } ${LOGIN_INPUT_INVALID} ${
            suffix
              ? LOGIN_INPUT_PR_SUFFIX
              : trailing
                ? LOGIN_INPUT_PR_TRAILING
                : LOGIN_INPUT_PR_PLAIN
          }`}
          style={
            suffix && paddingRight !== null ? { paddingRight } : undefined
          }
          {...inputProps}
        />
        {suffix && (
          <span
            ref={suffixRef}
            aria-hidden
            className={`pointer-events-none absolute inset-y-0 ${LOGIN_ICON_RIGHT} ${LOGIN_INPUT_SUFFIX}`}
          >
            {suffix}
          </span>
        )}
        {trailing && (
          <span className="absolute inset-y-0 right-1.5 flex items-center">
            {trailing}
          </span>
        )}
      </div>
      <FieldError id={id} message={error} />
      {showHint && (
        <p id={`${id}-hint`} className={LOGIN_FIELD_HINT}>
          {hint}
        </p>
      )}
    </div>
  );
}

interface DepartmentSelectProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
}

function DepartmentSelect({ id, value, onChange, error }: DepartmentSelectProps) {
  return (
    <div>
      <label htmlFor={id} className={LOGIN_LABEL}>
        학과 *
      </label>
      <div className="relative">
        <span
          className={`pointer-events-none absolute inset-y-0 ${LOGIN_ICON_LEFT} flex items-center ${LOGIN_ICON}`}
        >
          <GradCapIcon />
        </span>
        <select
          id={id}
          required
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`${LOGIN_INPUT} ${LOGIN_SELECT_EXTRA} ${LOGIN_INPUT_INVALID}`}
        >
          <option value="" disabled>
            학부·학과를 선택해 주세요
          </option>
          {DEPARTMENT_GROUPS.map((group) => (
            <optgroup key={group.faculty} label={group.faculty}>
              {group.departments.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <span
          className={`pointer-events-none absolute inset-y-0 ${LOGIN_ICON_RIGHT} flex items-center ${LOGIN_ICON}`}
        >
          <ChevronDownIcon />
        </span>
      </div>
      <FieldError id={id} message={error} />
      <p className={LOGIN_FIELD_HINT}>
        중부대 고양창의캠퍼스 기준 현재 학과명을 선택해 주세요.
      </p>
    </div>
  );
}

// ─────────────── 화면 틀 ───────────────

/** 화면에 고정된 배경 + 어두운 막. 카드가 길어져 스크롤돼도 배경은 그대로 */
function LoginBackground() {
  return (
    <div
      aria-hidden
      className="fixed inset-0 -z-10"
      style={{ backgroundColor: LOGIN_BG_OVERLAY_COLOR }}
    >
      <Image
        src={LOGIN_BACKGROUND.src}
        alt={LOGIN_BACKGROUND.alt}
        fill
        preload
        fetchPriority="high"
        sizes="100vw"
        className="object-cover object-center"
        style={{
          filter: `saturate(${LOGIN_BG_SATURATION}) brightness(${LOGIN_BG_BRIGHTNESS})`,
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          backgroundColor: LOGIN_BG_OVERLAY_COLOR,
          opacity: LOGIN_BG_OVERLAY_OPACITY,
        }}
      />
    </div>
  );
}

/**
 * 큰 화면에서 제목+카드 위치 (폰은 가운데 정렬 그대로)
 * - 세로(--login-top*): 위쪽 기준으로 놓고 윗부분을 고정 → 탭을 바꿔도 아래로만 늘어남.
 *   윗부분 = max(위 최소 여백, min(로그인 가운데 위치, 화면 높이 - 회원가입 높이 - 아래 여백))
 *   크기가 다른 두 경우(높은 화면 / 낮은 노트북)를 따로 계산. 아래 여백(--login-gap)도 회원가입 아래 여백과 같은 값이라
 *   회원가입이 들어갈 자리가 있으면 스크롤이 생기지 않음
 * - 가로(--login-shift): 왼쪽 여백을 더 줘서 가운데 정렬 기준을 오른쪽으로 밈.
 *   중심을 50% → N%로 옮기려면 (N-50)*2 % (padding %는 폭 기준)
 */
function loginTop(size: keyof typeof LOGIN_BLOCK_HEIGHT) {
  const centered = `calc(${LOGIN_CARD_CENTER_Y_LG}dvh - ${LOGIN_BLOCK_HEIGHT[size] / 2}px)`;
  const signupFits = `calc(100dvh - ${SIGNUP_BLOCK_HEIGHT[size] + LOGIN_SIGNUP_BOTTOM_GAP_LG}px)`;
  return `max(${LOGIN_CARD_MIN_TOP_LG}px, min(${centered}, ${signupFits}))`;
}

const LOGIN_POSITION_STYLE = {
  "--login-top": loginTop("compact"),
  "--login-top-tall": loginTop("tall"),
  "--login-gap": `${LOGIN_SIGNUP_BOTTOM_GAP_LG}px`,
  "--login-shift": `${(LOGIN_CARD_CENTER_X_LG - 50) * 2}%`,
} as CSSProperties;

function LoginShell({ children }: { children: ReactNode }) {
  return (
    <main
      className="relative isolate flex min-h-dvh flex-col items-center justify-center px-4 py-10 sm:px-6 sm:py-14 lg:justify-start lg:pt-(--login-top) lg-tall:pt-(--login-top-tall) lg:pb-(--login-gap) lg:pl-[calc(1.5rem+var(--login-shift))]"
      style={LOGIN_POSITION_STYLE}
    >
      <LoginBackground />
      {children}
    </main>
  );
}

function CampfireTitle() {
  return (
    <div
      className={`mb-6 flex items-center gap-3 text-xs lg-tall:mb-8 lg-tall:gap-4 lg-tall:text-sm font-semibold uppercase tracking-[0.35em] ${LOGIN_GOLD_TEXT}`}
    >
      <span aria-hidden className="h-px w-8 bg-current opacity-60 sm:w-12 lg-tall:w-16" />
      <span className="drop-shadow">JBU Campfire</span>
      <span aria-hidden className="h-px w-8 bg-current opacity-60 sm:w-12 lg-tall:w-16" />
    </div>
  );
}

function PrimaryButton({
  loading,
  children,
}: {
  loading: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="submit"
      disabled={loading}
      className={`${LOGIN_GOLD_GRADIENT} relative flex w-full items-center justify-center rounded-full ${LOGIN_PRIMARY_BUTTON} font-semibold shadow-lg shadow-black/30 transition hover:brightness-105 active:brightness-95 disabled:cursor-not-allowed disabled:opacity-60`}
    >
      {children}
      <span className={`absolute ${LOGIN_ICON_RIGHT} flex items-center`}>
        <ChevronRightIcon />
      </span>
    </button>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const supabase = createClient();
  const authAttemptRef = useRef(0);

  const [checkingSession, setCheckingSession] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [hasExistingProfile, setHasExistingProfile] = useState(false);
  const [needsDepartmentOnly, setNeedsDepartmentOnly] = useState(false);

  const [mode, setMode] = useState<Mode>("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  // 온보딩(또는 가입 시 함께 입력할 프로필)
  const [nickname, setNickname] = useState("");
  const [department, setDepartment] = useState("");

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function init() {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (!active) return;

      if (userError && userError.name !== "AuthSessionMissingError") {
        setError("세션 확인 중 오류가 발생했습니다. 새로고침해 주세요.");
        setCheckingSession(false);
        return;
      }

      if (!user) {
        setCheckingSession(false);
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("id, username, nickname, department")
        .eq("id", user.id)
        .maybeSingle();

      if (!active) return;

      if (profileError) {
        setError("프로필을 불러오지 못했습니다. 새로고침 후 다시 시도해 주세요.");
        setCheckingSession(false);
        return;
      }

      if (hasCompleteProfile(profile)) {
        router.replace("/");
        return;
      }

      const derivedUsername =
        profile?.username ?? extractUsernameFromEmail(user.email) ?? "";
      const missingDeptOnly = Boolean(
        profile?.nickname?.trim() &&
          derivedUsername &&
          !profile?.department?.trim()
      );

      setUserId(user.id);
      setHasExistingProfile(Boolean(profile));
      setNeedsDepartmentOnly(missingDeptOnly);
      setUsername(derivedUsername);
      if (profile?.nickname) setNickname(profile.nickname);
      if (profile?.department) setDepartment(profile.department);

      if (missingDeptOnly) {
        setMessage("기존 계정에 학과 정보가 없어요. 학과를 선택해 주세요.");
      }

      setCheckingSession(false);
    }

    init();

    return () => {
      active = false;
    };
  }, [router, supabase]);

  async function handleAuthSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);

    const usernameError = validateUsername(username);
    if (usernameError) {
      setError(usernameError);
      return;
    }

    const cleanUsername = normalizeUsername(username);
    const internalEmail = usernameToInternalEmail(cleanUsername);
    const attemptId = ++authAttemptRef.current;
    /** 회원가입 성공 후 메인 화면으로 이동 중이면 true: 버튼을 "처리 중..."으로 둬서 다시 눌리지 않게 */
    let navigating = false;

    setLoading(true);

    try {
      if (mode === "login") {
        const { data, error: signInError } =
          await supabase.auth.signInWithPassword({
            email: internalEmail,
            password,
          });

        if (signInError) {
          // 연결 실패를 "비밀번호 틀림"으로 안내하지 않도록 원래 오류를 넘김 (아래 catch에서 문구 결정)
          if (isNetworkError(signInError)) throw signInError;
          if (isRateLimitError(signInError)) throw new Error(RATE_LIMIT_ERROR_TEXT);
          throw new Error("아이디 또는 비밀번호가 올바르지 않습니다.");
        }
        if (!data.user) throw new Error("유저 정보를 불러오지 못했습니다.");

        // 인증 성공 즉시 비밀번호 초기화
        setPassword("");

        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("nickname, username, department")
          .eq("id", data.user.id)
          .maybeSingle();

        // 로그아웃 등으로 이전 시도가 무효화됐으면 중단
        if (attemptId !== authAttemptRef.current) return;

        if (profileError) {
          setUserId(data.user.id);
          setHasExistingProfile(false);
          setNeedsDepartmentOnly(false);
          setUsername(extractUsernameFromEmail(data.user.email) ?? cleanUsername);
          setError(
            "로그인은 되었지만 프로필을 불러오지 못했습니다. 아래에서 다시 저장하거나 새로고침해 주세요."
          );
          return;
        }

        if (hasCompleteProfile(profile)) {
          navigating = true;
          router.replace("/");
          router.refresh();
          return;
        }

        const derivedUsername =
          profile?.username ?? extractUsernameFromEmail(data.user.email) ?? cleanUsername;
        const missingDeptOnly = Boolean(
          profile?.nickname?.trim() &&
            derivedUsername &&
            !profile?.department?.trim()
        );

        setUserId(data.user.id);
        setHasExistingProfile(Boolean(profile));
        setNeedsDepartmentOnly(missingDeptOnly);
        setUsername(derivedUsername);
        if (profile?.nickname) setNickname(profile.nickname);
        if (profile?.department) setDepartment(profile.department);

        setMessage(
          missingDeptOnly
            ? "기존 계정에 학과 정보가 없어요. 학과를 선택해 주세요."
            : "로그인 완료! 닉네임과 학과를 설정해 주세요."
        );
      } else {
        const trimmedNickname = nickname.trim();
        if (trimmedNickname.length < 2) {
          throw new Error("닉네임은 2자 이상으로 입력해 주세요.");
        }

        const selectedDepartment = department.trim();
        if (!selectedDepartment) {
          throw new Error("학과를 선택해 주세요.");
        }

        // 아이디 중복 선확인 (밑줄(_) 와일드카드 방지를 위해 eq 사용)
        const { data: existing } = await supabase
          .from("profiles")
          .select("id")
          .eq("username", cleanUsername)
          .maybeSingle();

        if (attemptId !== authAttemptRef.current) return;

        if (existing) {
          throw new Error("이미 사용 중인 아이디입니다.");
        }

        const { data, error: signUpError } = await supabase.auth.signUp({
          email: internalEmail,
          password,
        });

        if (signUpError) {
          // 이미 가입된 계정이면 Supabase 영어 문구("User already registered") 대신 안내 문구로
          if (
            signUpError.code === "user_already_exists" ||
            /already registered/i.test(signUpError.message)
          ) {
            throw new Error("이미 사용 중인 아이디입니다.");
          }
          if (isRateLimitError(signUpError)) throw new Error(RATE_LIMIT_ERROR_TEXT);
          throw signUpError;
        }
        if (!data.user) throw new Error("회원가입 처리에 실패했습니다.");

        if (!data.session) {
          throw new Error(
            "Supabase Auth에서 Confirm email이 켜져 있어 가입이 막혔습니다. 대시보드에서 꺼주세요."
          );
        }

        if (attemptId !== authAttemptRef.current) return;

        // Auth 계정 생성 성공 즉시 비밀번호 초기화
        // (온보딩 화면 전환은 프로필 저장이 실패했을 때만: 성공하면 바로 메인 화면으로 이동)
        setPassword("");

        const { error: profileError } = await supabase.from("profiles").upsert(
          {
            id: data.user.id,
            username: cleanUsername,
            nickname: trimmedNickname,
            department: selectedDepartment,
            avatar_key: DEFAULT_AVATAR_KEY,
          },
          { onConflict: "id" }
        );

        if (attemptId !== authAttemptRef.current) return;

        if (profileError) {
          // 계정은 만들어졌으니 프로필 설정 화면으로 전환해서 다시 저장할 수 있게
          setUserId(data.user.id);
          setHasExistingProfile(false);
          setNeedsDepartmentOnly(false);
          setUsername(cleanUsername);
          if (profileError.code === "23505") {
            throw new Error("이미 사용 중인 아이디 또는 닉네임입니다.");
          }
          throw new Error(
            "계정은 생성되었지만 프로필 저장에 실패했습니다. 아래에서 다시 저장해 주세요."
          );
        }

        navigating = true;
        router.replace("/");
        router.refresh();
      }
    } catch (err) {
      if (attemptId !== authAttemptRef.current) return;
      setError(
        isNetworkError(err)
          ? NETWORK_ERROR_TEXT
          : err instanceof Error
            ? err.message
            : "인증 처리 중 오류가 발생했습니다."
      );
    } finally {
      if (attemptId === authAttemptRef.current && !navigating) {
        setLoading(false);
      }
    }
  }

  async function handleOnboardingSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!userId) return;

    const usernameError = validateUsername(username);
    if (usernameError) {
      setError(usernameError);
      return;
    }

    const trimmedNickname = nickname.trim();
    if (trimmedNickname.length < 2) {
      setError("닉네임은 2자 이상으로 입력해 주세요.");
      return;
    }

    const selectedDepartment = department.trim();
    if (!selectedDepartment) {
      setError("학과를 선택해 주세요.");
      return;
    }

    const attemptId = authAttemptRef.current;
    setError(null);
    setLoading(true);

    try {
      const cleanUsername = normalizeUsername(username);

      const { error: saveError } = hasExistingProfile
        ? await supabase
            .from("profiles")
            .update({
              username: cleanUsername,
              nickname: trimmedNickname,
              department: selectedDepartment,
            })
            .eq("id", userId)
        : await supabase.from("profiles").upsert(
            {
              id: userId,
              username: cleanUsername,
              nickname: trimmedNickname,
              department: selectedDepartment,
              avatar_key: DEFAULT_AVATAR_KEY,
            },
            { onConflict: "id" }
          );

      if (attemptId !== authAttemptRef.current) return;

      if (saveError) {
        if (saveError.code === "23505") {
          throw new Error("이미 사용 중인 아이디 또는 닉네임입니다.");
        }
        throw saveError;
      }

      router.replace("/");
      router.refresh();
    } catch (err) {
      if (attemptId !== authAttemptRef.current) return;
      setError(
        isNetworkError(err)
          ? NETWORK_ERROR_TEXT
          : err instanceof Error
            ? err.message
            : "프로필 저장 중 오류가 발생했습니다."
      );
    } finally {
      if (attemptId === authAttemptRef.current) {
        setLoading(false);
      }
    }
  }

  async function handleSignOut() {
    authAttemptRef.current += 1;
    setError(null);

    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) {
      setError("로그아웃에 실패했습니다. 다시 시도해 주세요.");
      return;
    }

    setUserId(null);
    setHasExistingProfile(false);
    setNeedsDepartmentOnly(false);
    setUsername("");
    setPassword("");
    setNickname("");
    setDepartment("");
    setMessage(null);
    setError(null);
  }

  // ─── 칸별 검사: 통과하면 기존 처리 함수를 그대로 호출 (처리 로직은 건드리지 않음) ───

  /** 틀린 칸 문구를 표시하고 첫 번째로 틀린 칸에 포커스. 모두 맞으면 true */
  function validateFields(checks: readonly FieldCheck[]): boolean {
    const errors: FieldErrors = {};
    for (const [id, message] of checks) {
      if (message) errors[id] = message;
    }
    setFieldErrors(errors);

    const firstInvalid = checks.find(([, message]) => message);
    if (firstInvalid) {
      document.getElementById(firstInvalid[0])?.focus();
      return false;
    }
    return true;
  }

  /** 칸을 고치기 시작하면 그 칸 문구만 지움 */
  function clearFieldError(id: string) {
    setFieldErrors((prev) => {
      if (!prev[id]) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }

  function onAuthFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    const checks: FieldCheck[] = [
      ["auth-username", checkUsername(username)],
      ["auth-password", checkPassword(password)],
    ];
    if (mode === "signup") {
      checks.push(
        ["signup-nickname", checkNickname(nickname)],
        ["signup-department", checkDepartment(department)]
      );
    }
    if (!validateFields(checks)) return;
    handleAuthSubmit(e);
  }

  function onOnboardingFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    // 아이디 칸은 읽기 전용이라 브라우저도 검사하지 않음 → 그대로 제외
    const checks: FieldCheck[] = [
      ["onboarding-nickname", checkNickname(nickname)],
      ["onboarding-department", checkDepartment(department)],
    ];
    if (!validateFields(checks)) return;
    handleOnboardingSubmit(e);
  }

  if (checkingSession) {
    return (
      <LoginShell>
        <p className="text-sm text-white/70">세션을 확인하는 중...</p>
      </LoginShell>
    );
  }

  const tabClass = (active: boolean) =>
    `rounded-full ${LOGIN_TAB} font-semibold transition ${
      active
        ? `${LOGIN_GOLD_GRADIENT} shadow-md shadow-black/30`
        : "text-white/60 hover:text-white/85"
    }`;

  const passwordToggle = (
    <button
      type="button"
      onClick={() => setShowPassword((v) => !v)}
      aria-label={showPassword ? "비밀번호 숨기기" : "비밀번호 보기"}
      aria-pressed={showPassword}
      className="flex h-9 w-9 lg-tall:h-11 lg-tall:w-11 items-center justify-center rounded-full text-white/55 transition hover:bg-white/10 hover:text-white/85"
    >
      {showPassword ? <EyeOffIcon /> : <EyeIcon />}
    </button>
  );

  return (
    <LoginShell>
      <CampfireTitle />

      <div className={LOGIN_GLASS_CARD}>
        {!userId && (
          <div className="mb-6 grid grid-cols-2 rounded-full border border-white/10 bg-black/20 p-1 lg-tall:mb-8">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setFieldErrors({});
                setError(null);
                setMessage(null);
              }}
              className={tabClass(mode === "login")}
            >
              로그인
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setFieldErrors({});
                setError(null);
                setMessage(null);
              }}
              className={tabClass(mode === "signup")}
            >
              회원가입
            </button>
          </div>
        )}

        <h1 className="text-2xl font-bold lg-tall:text-3xl text-white">
          {userId
            ? needsDepartmentOnly
              ? "학과 입력"
              : "프로필 설정"
            : mode === "login"
              ? "로그인"
              : "회원가입"}
        </h1>
        <p className={`mt-1 ${LOGIN_BODY_TEXT} text-white/60`}>
          {userId
            ? needsDepartmentOnly
              ? "캠퍼스 입장 전 학과를 한 번만 선택해 주세요."
              : "닉네임과 학과를 마무리해 주세요."
            : mode === "login"
              ? "다시 오셨네요, 캠퍼스로 들어가요."
              : "처음 오셨네요, 학교 메일로 시작해요."}
        </p>

        {error && (
          <div
            role="alert"
            className={`mt-4 rounded-2xl border border-red-400/40 bg-red-950/50 px-4 py-2.5 ${LOGIN_BODY_TEXT} text-red-200`}
          >
            {error}
          </div>
        )}

        {message && (
          <div
            role="status"
            className={`mt-4 rounded-2xl border border-amber-300/35 bg-amber-950/40 px-4 py-2.5 ${LOGIN_BODY_TEXT} text-amber-100`}
          >
            {message}
          </div>
        )}

        {!userId ? (
          <form noValidate onSubmit={onAuthFormSubmit} className="mt-5 space-y-4">
            <PillInput
              id="auth-username"
              label="아이디"
              icon={<UserIcon />}
              type="text"
              required
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                clearFieldError("auth-username");
              }}
              placeholder="예: jbu2026"
              suffix={SCHOOL_EMAIL_SUFFIX}
              error={fieldErrors["auth-username"]}
              hint={
                mode === "signup"
                  ? `학교 메일 앞부분 (${USERNAME_RULE_TEXT})`
                  : undefined
              }
            />

            <PillInput
              id="auth-password"
              label="비밀번호"
              icon={<LockIcon />}
              trailing={passwordToggle}
              type={showPassword ? "text" : "password"}
              required
              minLength={PASSWORD_MIN_LENGTH}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                clearFieldError("auth-password");
              }}
              placeholder="6자 이상 입력"
              error={fieldErrors["auth-password"]}
            />

            {mode === "signup" && (
              <>
                <PillInput
                  id="signup-nickname"
                  label="닉네임 *"
                  icon={<UserIcon />}
                  type="text"
                  required
                  maxLength={NICKNAME_MAX_LENGTH}
                  value={nickname}
                  onChange={(e) => {
                    setNickname(e.target.value);
                    clearFieldError("signup-nickname");
                  }}
                  placeholder="예: 모닥불"
                  error={fieldErrors["signup-nickname"]}
                />

                <DepartmentSelect
                  id="signup-department"
                  value={department}
                  onChange={(value) => {
                    setDepartment(value);
                    clearFieldError("signup-department");
                  }}
                  error={fieldErrors["signup-department"]}
                />
              </>
            )}

            <div className="pt-2">
              <PrimaryButton loading={loading}>
                {loading
                  ? "처리 중..."
                  : mode === "login"
                    ? "캠퍼스 입장하기"
                    : "가입하고 입장하기"}
              </PrimaryButton>
            </div>
          </form>
        ) : (
          <form
            noValidate
            onSubmit={onOnboardingFormSubmit}
            className="mt-6 space-y-4"
          >
            <PillInput
              id="onboarding-username"
              label="아이디"
              icon={<UserIcon />}
              type="text"
              required
              readOnly
              value={username}
              suffix={SCHOOL_EMAIL_SUFFIX}
            />

            <PillInput
              id="onboarding-nickname"
              label="닉네임 *"
              icon={<UserIcon />}
              type="text"
              required
              maxLength={NICKNAME_MAX_LENGTH}
              value={nickname}
              onChange={(e) => {
                setNickname(e.target.value);
                clearFieldError("onboarding-nickname");
              }}
              placeholder="예: 모닥불"
              error={fieldErrors["onboarding-nickname"]}
            />

            <DepartmentSelect
              id="onboarding-department"
              value={department}
              onChange={(value) => {
                setDepartment(value);
                clearFieldError("onboarding-department");
              }}
              error={fieldErrors["onboarding-department"]}
            />

            <div className="space-y-3 pt-2">
              <PrimaryButton loading={loading}>
                {loading ? "저장 중..." : "캠퍼스 입장하기"}
              </PrimaryButton>

              <button
                type="button"
                onClick={handleSignOut}
                className="w-full rounded-full border border-white/15 py-2.5 text-xs font-medium lg-tall:py-3 lg-tall:text-sm text-white/65 transition hover:bg-white/10 hover:text-white/85"
              >
                로그아웃
              </button>
            </div>
          </form>
        )}
      </div>
    </LoginShell>
  );
}
