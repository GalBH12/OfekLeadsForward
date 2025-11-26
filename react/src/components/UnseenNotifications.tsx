export async function fetchUnseenNotifications(): Promise<any[]> {
  const token = localStorage.getItem("token");
  try {
    const res = await fetch("/api/important-message/unseen", {
      headers: { Authorization: `Bearer ${token}` },
    });
    const unseenData = await res.json();
    if (Array.isArray(unseenData.unseen)) {
      return unseenData.unseen;
    }
    return [];
  } catch {
    return [];
  }
}