// src/hooks/useDocumentUpload.ts
import { useState } from "react";

export default function useDocumentUpload() {
  const [uploading, setUploading] = useState<{ hod: boolean; interview: boolean }>({
    hod: false,
    interview: false,
  });

  const upload = async (
    soldierId: string,
    file: File,
    type: "hod" | "interview",
    filename: string
  ) => {
    setUploading((prev) => ({ ...prev, [type]: true }));

    try {
      // 1️⃣ להמיר את הקובץ ל-base64 (data URL)
      const fileBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string); // data:application/pdf;base64,XXXX
        reader.onerror = () => reject(reader.error || new Error("Failed to read file"));
        reader.readAsDataURL(file);
      });

      const token = localStorage.getItem("token");

      // 2️⃣ לשלוח לראוט החדש: /api/soldier/:soldierId/upload-base64/:type
      const res = await fetch(`/api/soldier/${soldierId}/upload-base64/${type}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          fileBase64,
          filename,
          contentType: file.type || "application/pdf",
        }),
      });

      if (!res.ok) {
        const text = await res.text().catch(() => "");
        console.error("Upload failed:", res.status, text);
        throw new Error(`Upload failed: ${res.status}`);
      }

      const data = await res.json();
      return data;
    } finally {
      setUploading((prev) => ({ ...prev, [type]: false }));
    }
  };

  return { upload, uploading };
}
