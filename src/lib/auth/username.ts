const USERNAME_REGEX = /^[a-z0-9_]{3,20}$/;
const INTERNAL_EMAIL_DOMAIN = "id.jbc.local";

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export function validateUsername(raw: string): string | null {
  const value = normalizeUsername(raw);
  if (!USERNAME_REGEX.test(value)) {
    return "아이디는 영문 소문자, 숫자, 밑줄(_)로 3~20자만 입력해 주세요.";
  }
  return null;
}

export function usernameToInternalEmail(raw: string): string {
  const value = normalizeUsername(raw);
  return `${value}@${INTERNAL_EMAIL_DOMAIN}`;
}