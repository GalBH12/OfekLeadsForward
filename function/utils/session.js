// Firebase Hosting forwards only the reserved __session cookie to rewritten
// Cloud Functions. Other cookie names are stripped before reaching Express.
const COOKIE_NAME = "__session";
const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

export function readCookie(req, name = COOKIE_NAME) {
  const header = String(req.headers.cookie || "");
  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0) continue;
    const key = part.slice(0, separator).trim();
    if (key === name) return decodeURIComponent(part.slice(separator + 1).trim());
  }
  return null;
}

export function setSessionCookie(res, token) {
  res.setHeader("Set-Cookie", `${COOKIE_NAME}=${encodeURIComponent(token)}; Max-Age=${SESSION_MAX_AGE_SECONDS}; Path=/; HttpOnly; Secure; SameSite=Strict`);
}

export function clearSessionCookie(res) {
  res.setHeader("Set-Cookie", `${COOKIE_NAME}=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Strict`);
}

export function hasSessionCookie(req) {
  return Boolean(readCookie(req));
}
