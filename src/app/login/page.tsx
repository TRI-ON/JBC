"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  normalizeUsername,
  usernameToInternalEmail,
  validateUsername,
} from "@/lib/auth/username";
import { DEPARTMENT_GROUPS } from "@/constants/departments";

type Mode = "login" | "signup";

const DEFAULT_AVATAR_KEY = "default_char";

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

interface DepartmentSelectProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
}

function DepartmentSelect({ id, value, onChange }: DepartmentSelectProps) {
  return (
    <div>
      <label
        htmlFor={id}
        className="block text-sm font-medium text-neutral-700"
      >
        학과 *
      </label>
      <select
        id={id}
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 outline-none focus:border-amber-500"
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
      <p className="mt-1 text-xs text-neutral-500">
        중부대 고양창의캠퍼스 기준 현재 학과명을 선택해 주세요. (토목공학전공은
        재학생 기준 포함)
      </p>
    </div>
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

    setLoading(true);

    try {
      if (mode === "login") {
        const { data, error: signInError } =
          await supabase.auth.signInWithPassword({
            email: internalEmail,
            password,
          });

        if (signInError) {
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

        if (signUpError) throw signUpError;
        if (!data.user) throw new Error("회원가입 처리에 실패했습니다.");

        if (!data.session) {
          throw new Error(
            "Supabase Auth에서 Confirm email이 켜져 있어 가입이 막혔습니다. 대시보드에서 꺼주세요."
          );
        }

        if (attemptId !== authAttemptRef.current) return;

        // Auth 계정 생성 성공 즉시 비밀번호 초기화 및 온보딩 상태 전환
        setPassword("");
        setUserId(data.user.id);
        setHasExistingProfile(false);
        setNeedsDepartmentOnly(false);
        setUsername(cleanUsername);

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
          if (profileError.code === "23505") {
            throw new Error("이미 사용 중인 아이디 또는 닉네임입니다.");
          }
          throw new Error(
            "계정은 생성되었지만 프로필 저장에 실패했습니다. 아래에서 다시 저장해 주세요."
          );
        }

        router.replace("/");
        router.refresh();
      }
    } catch (err) {
      if (attemptId !== authAttemptRef.current) return;
      setError(
        err instanceof Error ? err.message : "인증 처리 중 오류가 발생했습니다."
      );
    } finally {
      if (attemptId === authAttemptRef.current) {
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
        err instanceof Error ? err.message : "프로필 저장 중 오류가 발생했습니다."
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

  if (checkingSession) {
    return (
      <main className="flex min-h-screen items-center justify-center p-6">
        <p className="text-sm text-neutral-500">세션을 확인하는 중...</p>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12">
      <div className="rounded-2xl border border-neutral-200 bg-white p-8 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wider text-amber-600">
          JBC · JBU Campfire
        </p>
        <h1 className="mt-1 text-2xl font-bold text-neutral-900">
          {userId
            ? needsDepartmentOnly
              ? "학과 입력"
              : "프로필 설정"
            : mode === "login"
              ? "로그인"
              : "회원가입"}
        </h1>
        <p className="mt-1 text-sm text-neutral-500">
          {userId
            ? needsDepartmentOnly
              ? "광장 입장 전 학과를 한 번만 선택해 주세요."
              : "닉네임과 학과를 마무리해 주세요."
            : "이메일 없이 아이디와 비밀번호로 시작할 수 있어요."}
        </p>

        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        )}

        {message && (
          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
            {message}
          </div>
        )}

        {!userId ? (
          <>
            <div className="mt-6 grid grid-cols-2 rounded-lg bg-neutral-100 p-1 text-sm">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError(null);
                  setMessage(null);
                }}
                className={`rounded-md py-1.5 font-medium transition ${
                  mode === "login"
                    ? "bg-white text-neutral-900 shadow-sm"
                    : "text-neutral-600"
                }`}
              >
                로그인
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("signup");
                  setError(null);
                  setMessage(null);
                }}
                className={`rounded-md py-1.5 font-medium transition ${
                  mode === "signup"
                    ? "bg-white text-neutral-900 shadow-sm"
                    : "text-neutral-600"
                }`}
              >
                회원가입
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="auth-username"
                  className="block text-sm font-medium text-neutral-700"
                >
                  아이디
                </label>
                <input
                  id="auth-username"
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="예: jbu_fox"
                  className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="block text-sm font-medium text-neutral-700"
                >
                  비밀번호
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="6자 이상 입력"
                  className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 outline-none focus:border-amber-500"
                />
              </div>

              {mode === "signup" && (
                <>
                  <div>
                    <label
                      htmlFor="signup-nickname"
                      className="block text-sm font-medium text-neutral-700"
                    >
                      닉네임 *
                    </label>
                    <input
                      id="signup-nickname"
                      type="text"
                      required
                      maxLength={20}
                      value={nickname}
                      onChange={(e) => setNickname(e.target.value)}
                      placeholder="예: 모닥불러버"
                      className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 outline-none focus:border-amber-500"
                    />
                  </div>

                  <DepartmentSelect
                    id="signup-department"
                    value={department}
                    onChange={setDepartment}
                  />
                </>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-amber-600 py-2.5 text-sm font-semibold text-white transition hover:bg-amber-700 disabled:opacity-50"
              >
                {loading
                  ? "처리 중..."
                  : mode === "login"
                    ? "로그인하기"
                    : "가입하고 입장하기"}
              </button>
            </form>
          </>
        ) : (
          <form onSubmit={handleOnboardingSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="onboarding-username"
                className="block text-sm font-medium text-neutral-700"
              >
                아이디
              </label>
              <input
                id="onboarding-username"
                type="text"
                required
                readOnly
                value={username}
                className="mt-1 w-full rounded-lg border border-neutral-200 bg-neutral-100 px-3 py-2 text-sm text-neutral-600 outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="onboarding-nickname"
                className="block text-sm font-medium text-neutral-700"
              >
                닉네임 *
              </label>
              <input
                id="onboarding-nickname"
                type="text"
                required
                maxLength={20}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="예: 모닥불러버"
                className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 outline-none focus:border-amber-500"
              />
            </div>

            <DepartmentSelect
              id="onboarding-department"
              value={department}
              onChange={setDepartment}
            />

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-amber-600 py-2.5 text-sm font-semibold text-white transition hover:bg-amber-700 disabled:opacity-50"
            >
              {loading ? "저장 중..." : "광장 입장하기"}
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              className="w-full rounded-lg border border-neutral-200 py-2 text-xs font-medium text-neutral-600 hover:bg-neutral-50"
            >
              로그아웃
            </button>
          </form>
        )}
      </div>
    </main>
  );
}