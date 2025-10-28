import { useEffect, useState } from "react";
import type { Soldier } from "../types";

interface Props {
  soldier: Soldier;
  onClick?: (s: Soldier) => void;
}

export default function SoldierCard({ soldier, onClick }: Props) {
  const publicUrl = soldier._id ? `/api/profile/avatar/${soldier._id}` : undefined;
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    let obj: string | null = null;
    let cancelled = false;
    setBlobUrl(null);
    setHasError(false);

    if (!soldier._id) return;

    const token = localStorage.getItem("token");
    // If server requires Authorization header, fetch the image as blob
    if (token) {
      (async () => {
        try {
          const res = await fetch(`/api/profile/avatar/${soldier._id}`, {
            headers: { Authorization: `Bearer ${token}` }
          });
          if (!res.ok) {
            setHasError(true);
            return;
          }
          const contentType = (res.headers.get("content-type") || "").toLowerCase();
          if (!contentType.startsWith("image/")) {
            setHasError(true);
            return;
          }
          const blob = await res.blob();
          obj = URL.createObjectURL(blob);
          if (!cancelled) setBlobUrl(obj);
        } catch (e) {
          setHasError(true);
        }
      })();
    }
    // cleanup
    return () => {
      cancelled = true;
      if (obj) URL.revokeObjectURL(obj);
    };
  }, [soldier._id]);

  const src = blobUrl ?? publicUrl;

  return (
    <div
      onClick={() => onClick?.(soldier)}
      style={{ border: "1px solid #eee", padding: 8, borderRadius: 8, cursor: "pointer", textAlign: "center" }}
    >
      {src && !hasError ? (
        <img
          src={src}
          alt="avatar"
          style={{ width: 48, height: 48, borderRadius: "50%", objectFit: "cover" }}
          onError={e => {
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
            fontSize: 30 /* increased "man" size */,
            lineHeight: 1
          }}
        >
          👤
        </div>
      )}
      <div style={{ marginTop: 8 }}><strong>{soldier.displayName}</strong></div>
      <div style={{ fontSize: 12, color: "#888" }}>{soldier.unitId}</div>
    </div>
  );
}