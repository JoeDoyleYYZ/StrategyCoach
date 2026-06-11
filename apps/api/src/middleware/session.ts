import { createHmac, timingSafeEqual } from "node:crypto";

const COOKIE_NAME = "sc_session";

export function signSessionUserId(userId: string, secret: string): string {
  const sig = createHmac("sha256", secret).update(userId).digest("hex");
  return `${userId}.${sig}`;
}

export function verifySessionCookie(
  cookieValue: string | undefined,
  secret: string,
): string | null {
  if (!cookieValue) {
    return null;
  }
  const dot = cookieValue.lastIndexOf(".");
  if (dot <= 0) {
    return null;
  }
  const userId = cookieValue.slice(0, dot);
  const sig = cookieValue.slice(dot + 1);
  const expected = createHmac("sha256", secret).update(userId).digest("hex");
  try {
    const a = Buffer.from(sig, "utf8");
    const b = Buffer.from(expected, "utf8");
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      return null;
    }
  } catch {
    return null;
  }
  return userId;
}

export function parseSessionCookie(
  cookieHeader: string | undefined,
): string | undefined {
  if (!cookieHeader) {
    return undefined;
  }
  for (const part of cookieHeader.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === COOKIE_NAME) {
      return rest.join("=");
    }
  }
  return undefined;
}

export function sessionCookieHeader(
  userId: string,
  secret: string,
): string {
  const value = signSessionUserId(userId, secret);
  return `${COOKIE_NAME}=${value}; Path=/; HttpOnly; SameSite=Lax`;
}
