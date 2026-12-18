"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  normalizeUsername,
  usernameToInternalEmail,
  validateUsername,
} from "@/lib/auth/username";

type Mode = "login" | "signup";

const DEFAULT_AVATAR_KEY = "default_char";

export default function LoginPage() {
  const router = useRouter();
  const supabase = createClient();

  const [checkingSession, setCheckingSession] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);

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
      } = await supabase.auth.getUser();

      if (!active) return;

      if (!user) {
        setCheckingSession(false);
        return;
      }

      setUserId(user.id);

      const { data: profile } = await supabase
        .from("profiles")
        .select("id, username, nickname")
        .eq("id", user.id)
        .maybeSingle();

      if (!active) return;

      if (profile?.nickname && profile?.username) {
        router.replace("/");
        return;
      }

      if (profile?.username) {
        setUsername(profile.username);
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

        setUserId(data.user.id);

        const { data: profile } = await supabase
          .from("profiles")
          .select("nickname, username")
          .eq("id", data.user.id)
          .maybeSingle();

        if (profile?.nickname && profile?.username) {
          router.replace("/");
          router.refresh();
        } else {
          setMessage("로그인 완료! 닉네임과 학과를 설정해 주세요.");
        }
      } else {
        const trimmedNickname = nickname.trim();
        if (trimmedNickname.length < 2) {
          throw new Error("닉네임은 2자 이상으로 입력해 주세요.");
        }

        // 아이디 중복 선확인
        const { data: existing } = await supabase
          .from("profiles")
          .select("id")
          .ilike("username", cleanUsername)
          .maybeSingle();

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

        const { error: profileError } = await supabase.from("profiles").upsert(
          {
            id: data.user.id,
            username: cleanUsername,
            nickname: trimmedNickname,
            department: department.trim() || null,
            avatar_key: DEFAULT_AVATAR_KEY,
          },
          { onConflict: "id" }
        );

        if (profileError) {
          if (profileError.code === "23505") {
            throw new Error("이미 사용 중인 아이디 또는 닉네임입니다.");
          }
          throw profileError;
        }

        router.replace("/");
        router.refresh();
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "인증 처리 중 오류가 발생했습니다."
      );
    } finally {
      setLoading(false);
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

    setError(null);
    setLoading(true);

    try {
      const { error: upsertError } = await supabase.from("profiles").upsert(
        {
          id: userId,
          username: normalizeUsername(username),
          nickname: trimmedNickname,
          department: department.trim() || null,
          avatar_key: DEFAULT_AVATAR_KEY,
        },
        { onConflict: "id" }
      );

      if (upsertError) {
        if (upsertError.code === "23505") {
          throw new Error("이미 사용 중인 아이디 또는 닉네임입니다.");
        }
        throw upsertError;
      }

      router.replace("/");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "프로필 저장 중 오류가 발생했습니다."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    setUserId(null);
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
          {userId ? "프로필 설정" : mode === "login" ? "로그인" : "회원가입"}
        </h1>
        <p className="mt-1 text-sm text-neutral-500">
          {userId
            ? "아이디와 닉네임을 마무리해 주세요."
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
                <label className="block text-sm font-medium text-neutral-700">
                  아이디
                </label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="예: jbu_fox"
                  className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-700">
                  비밀번호
                </label>
                <input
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
                    <label className="block text-sm font-medium text-neutral-700">
                      닉네임 *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={20}
                      value={nickname}
                      onChange={(e) => setNickname(e.target.value)}
                      placeholder="예: 모닥불러버"
                      className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 outline-none focus:border-amber-500"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-neutral-700">
                      학과 (선택)
                    </label>
                    <input
                      type="text"
                      maxLength={40}
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      placeholder="예: 게임소프트웨어학과"
                      className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 outline-none focus:border-amber-500"
                    />
                  </div>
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
              <label className="block text-sm font-medium text-neutral-700">
                아이디
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="예: jbu_fox"
                className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-neutral-700">
                닉네임 *
              </label>
              <input
                type="text"
                required
                maxLength={20}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="예: 모닥불러버"
                className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-neutral-700">
                학과 (선택)
              </label>
              <input
                type="text"
                maxLength={40}
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="예: 게임소프트웨어학과"
                className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 outline-none focus:border-amber-500"
              />
            </div>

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