import { useEffect, useState } from "react";
import type { SoldierCardProps } from "../types";

export default function SoldierCard({ soldier, onClick }: SoldierCardProps) {
  const [hasError, setHasError] = useState(false);

  // אם עדכנת את הטיפוס ב-types, אפשר פשוט: const avatarSrc = soldier.avatar?.dataUrl ?? null;
  const avatarSrc: string | null =
    (soldier as any).avatar?.dataUrl ?? null;

  // בכל פעם שמחליפים חייל – מאפסים שגיאה
  useEffect(() => {
    setHasError(false);
  }, [soldier._id]);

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