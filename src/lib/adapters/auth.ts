import type { AuthSessionAdapter, SessionUser, UserRole } from "@/types/auth";

export const DEMO_SESSION_COOKIE_NAME = "nhungoc_session";

const VALID_ROLES: ReadonlySet<UserRole> = new Set([
  "customer",
  "admin",
  "staff",
]);

function isValidRole(value: unknown): value is UserRole {
  return typeof value === "string" && VALID_ROLES.has(value as UserRole);
}

function normalizeSessionCandidate(raw: unknown): SessionUser | null {
  if (!raw || typeof raw !== "object") return null;
  const candidate = raw as {
    userId?: unknown;
    role?: unknown;
    name?: unknown;
    email?: unknown;
  };

  if (typeof candidate.userId !== "string") return null;
  const userId = candidate.userId.trim();
  if (!userId) return null;

  if (!isValidRole(candidate.role)) return null;

  const session: SessionUser = {
    userId,
    role: candidate.role,
  };

  if (typeof candidate.name === "string" && candidate.name.trim()) {
    session.name = candidate.name.trim();
  }
  if (typeof candidate.email === "string" && candidate.email.trim()) {
    session.email = candidate.email.trim();
  }

  return session;
}

function parseCookieMap(cookieHeader: string | null): Map<string, string> {
  const map = new Map<string, string>();
  if (!cookieHeader) return map;

  const pairs = cookieHeader.split(";");
  for (const pair of pairs) {
    const eqIndex = pair.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = pair.slice(0, eqIndex).trim();
    const value = pair.slice(eqIndex + 1).trim();
    if (key) {
      map.set(key, value);
    }
  }
  return map;
}

function parseSessionCookieValue(rawValue: string): SessionUser | null {
  const trimmed = rawValue.trim();
  if (!trimmed) return null;

  const candidates: string[] = [];
  try {
    candidates.push(decodeURIComponent(trimmed));
  } catch {
    candidates.push(trimmed);
  }

  for (const candidate of candidates) {
    if (candidate.startsWith("{")) {
      try {
        return normalizeSessionCandidate(JSON.parse(candidate) as unknown);
      } catch {
        return null;
      }
    }
    try {
      const decoded = Buffer.from(candidate, "base64url").toString("utf8");
      if (decoded.startsWith("{")) {
        return normalizeSessionCandidate(JSON.parse(decoded) as unknown);
      }
    } catch {
      return null;
    }
  }

  return null;
}

export function serializeSessionCookie(user: SessionUser): string {
  return encodeURIComponent(JSON.stringify(user));
}

export class HeaderAndCookieAuthAdapter implements AuthSessionAdapter {
  async getSession(request: Request): Promise<SessionUser | null> {
    const cookies = parseCookieMap(request.headers.get("cookie"));
    const cookieVal = cookies.get(DEMO_SESSION_COOKIE_NAME);
    if (cookieVal !== undefined) {
      return parseSessionCookieValue(cookieVal);
    }

    const headerUserId = request.headers.get("x-user-id")?.trim();
    if (!headerUserId) {
      return null;
    }

    const rawRole = request.headers.get("x-user-role")?.trim();
    const role = rawRole && rawRole.length > 0 ? rawRole : "customer";
    if (!isValidRole(role)) {
      return null;
    }

    const session: SessionUser = {
      userId: headerUserId,
      role,
    };

    const rawName = request.headers.get("x-user-name")?.trim();
    if (rawName) {
      try {
        session.name = decodeURIComponent(rawName);
      } catch {
        session.name = rawName;
      }
    }

    const email = request.headers.get("x-user-email")?.trim();
    if (email) session.email = email;

    return session;
  }
}

interface AuthGlobalState {
  adapter: AuthSessionAdapter;
}

const defaultAuthAdapter: AuthSessionAdapter = {
  async getSession(request) {
    if (process.env.NODE_ENV === "test") return headerAndCookieAuthAdapter.getSession(request);
    const { sessionCookie, sessionUser } = await import("@/lib/auth");
    const token = parseCookieMap(request.headers.get("cookie")).get(sessionCookie);
    const user = await sessionUser(token);
    if (user) {
      return {
        userId: user.id,
        name: user.name,
        email: user.email,
        role: user.role === "ADMIN" ? "admin" : "customer",
      };
    }
    return null;
  },
};

const headerAndCookieAuthAdapter = new HeaderAndCookieAuthAdapter();

const AUTH_GLOBAL_SYMBOL = Symbol.for("__bachhoanhungoc_auth_adapter__");

function getAuthState(): AuthGlobalState {
  const globalStore = globalThis as Record<symbol, AuthGlobalState | undefined>;
  let state = globalStore[AUTH_GLOBAL_SYMBOL];
  if (!state) {
    state = { adapter: defaultAuthAdapter };
    globalStore[AUTH_GLOBAL_SYMBOL] = state;
  }
  return state;
}

export function getAuthAdapter(): AuthSessionAdapter {
  return getAuthState().adapter;
}

export function setAuthAdapter(adapter: AuthSessionAdapter): void {
  getAuthState().adapter = adapter;
}

export function setAuthAdapterForTest(adapter: AuthSessionAdapter): void {
  getAuthState().adapter = adapter;
}

export function resetAuthAdapterForTest(): void {
  getAuthState().adapter = defaultAuthAdapter;
}

export async function getSessionFromRequest(
  request: Request
): Promise<SessionUser | null> {
  return getAuthAdapter().getSession(request);
}
