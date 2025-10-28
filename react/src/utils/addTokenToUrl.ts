export default function addTokenToUrl(url: string) {
  const token = localStorage.getItem("token");
  if (!token) return url;
  try {
    const resolved = new URL(url, window.location.origin);
    if (!resolved.searchParams.has("token")) resolved.searchParams.set("token", token);
    return resolved.toString();
  } catch {
    return url.includes("?") ? `${url}&token=${encodeURIComponent(token)}` : `${url}?token=${encodeURIComponent(token)}`;
  }
}