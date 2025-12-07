/**
 * SoldierCard Component
 * -----------------------------------------------------
 * Displays a soldier's profile card with avatar, name, and unit ID.
 * Handles avatar image loading errors and falls back to a default icon.
 * Allows clicking the card to trigger a callback with the soldier object.
 */

import { useEffect, useState } from "react";
import type { SoldierCardProps } from "../types";

export default function SoldierCard({ soldier, onClick }: SoldierCardProps) {
  // State for tracking avatar image loading errors
  const [hasError, setHasError] = useState(false);

  // Extracts the avatar image source from the soldier object
  const avatarSrc: string | null =
    (soldier as any).avatar?.dataUrl ?? null;

  // Resets error state when the soldier changes
  useEffect(() => {
    setHasError(false);
  }, [soldier._id]);

  /**
   * Renders the soldier card UI, including avatar, name, and unit ID.
   * Handles avatar image errors and displays a default icon if needed.
   * Supports click interaction to select the soldier.
   */
  return (
    <div
      onClick={() => onClick?.(soldier)}
      style={{
        border: "1px solid #eee",
        padding: 8,
        borderRadius: 8,
        cursor: "pointer",
        textAlign: "center",
      }}
    >
      {avatarSrc && !hasError ? (
        <img
          src={avatarSrc}
          alt="avatar"
          style={{
            width: 48,
            height: 48,
            borderRadius: "50%",
            objectFit: "cover",
          }}
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.display = "none";
            setHasError(true);
          }}
        />
      ) : (
        <div
          style={{
            width: 48,
            height: 48,
            borderRadius: "50%",
            background: "#ccc",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 30,
            lineHeight: 1,
          }}
        >
          👤
        </div>
      )}
      <div style={{ marginTop: 8 }}>
        <strong>{soldier.displayName}</strong>
      </div>
      <div style={{ fontSize: 12, color: "#888" }}>{soldier.unitId}</div>
    </div>
  );
}