export type UserRole = "customer" | "admin" | "staff";

export interface SessionUser {
  userId: string;
  role: UserRole;
  name?: string;
  email?: string;
}

export interface AuthSessionAdapter {
  getSession(request: Request): Promise<SessionUser | null>;
}
