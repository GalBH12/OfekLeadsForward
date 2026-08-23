export type StoredUser = {
  id?: string;
  _id?: string;
  role?: string;
  unitId?: string;
  [key: string]: unknown;
};

export function getStoredUser(): StoredUser | null {
  try {
    const raw = localStorage.getItem("user");
    return raw ? (JSON.parse(raw) as StoredUser) : null;
  } catch {
    return null;
  }
}

export function getStoredUserRole(): string | null {
  const user = getStoredUser();
  return typeof user?.role === "string" ? user.role : null;
}
