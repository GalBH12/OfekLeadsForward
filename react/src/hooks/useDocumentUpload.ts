/**
 * useDocumentUpload Hook
 * -----------------------------------------------------
 * Provides document upload functionality for soldier documents.
 * Manages uploading state for "hod" and "interview" document types.
 * Converts files to base64 data URLs and uploads them to the server.
 * Handles API requests, authentication, and error reporting.
 */

import { useState } from "react";

export default function useDocumentUpload() {
  // State for tracking upload status for each document type
  const [uploading, setUploading] = useState<{ hod: boolean; interview: boolean }>({
    hod: false,
    interview: false,
  });

  /**
   * Uploads a document for a soldier.
   * Converts the file to base64, sends it to the API, and returns the response data.
   * Handles authentication and updates uploading state.
   */
  const upload = async (
    soldierId: string,
    file: File,
    type: "hod" | "interview",
    filename: string
  ) => {
    setUploading((prev) => ({ ...prev, [type]: true }));

    try {
      const token = localStorage.getItem("token");
      const formData = new FormData();
      formData.append("file", file, filename);
      formData.append("type", type);

      const res = await fetch(`/api/soldier/${soldierId}/documents`, {
        method: "POST",
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: formData,
      });

      if (!res.ok) {
        const text = await res.text().catch(() => "");
        console.error("Upload failed:", res.status, text);
        let message = `Upload failed: ${res.status}`;
        try { message = JSON.parse(text)?.error || message; } catch {}
        throw new Error(message);
      }

      const data = await res.json();
      return data;
    } finally {
      setUploading((prev) => ({ ...prev, [type]: false }));
    }
  };

  // Returns the upload function and uploading state
  return { upload, uploading };
}
