/**
 * useSoldiers Hook
 * -----------------------------------------------------
 * Fetches the list of soldiers for a given unit or all users for admin.
 * Manages loading and error states.
 * Uses authentication token from localStorage for API requests.
 * Returns soldiers array, loading indicator, and error message.
 */

import { useEffect, useState } from "react";
import type { Soldier } from "../types";

export function useSoldiers(unitId?: string, isAdmin = false) {
  const [soldiers, setSoldiers] = useState<Soldier[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    const url = isAdmin ? "/api/all-users" : `/api/unit/${unitId}/soldiers`;
    fetch(url, { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } })
      .then(response => response.json())
      .then(Data => { setSoldiers(Data); setLoading(false); })
      .catch(fetchError => { console.error("useSoldiers fetch error:", fetchError); setError("שגיאה בטעינת החיילים"); setLoading(false); });
  }, [unitId, isAdmin]);

  return { soldiers, loading, error };
}