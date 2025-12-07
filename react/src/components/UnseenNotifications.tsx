/**
 * fetchUnseenNotifications Utility Function
 * -----------------------------------------------------
 * Fetches unseen important notifications for the current user from the API.
 * Uses the authentication token from localStorage for authorization.
 * Returns an array of unseen notification objects.
 * Handles errors gracefully and returns an empty array if the request fails.
 */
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