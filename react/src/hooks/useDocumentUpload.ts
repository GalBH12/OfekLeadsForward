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
      // Converts the file to a base64 data URL
      const fileBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string); // data:application/pdf;base64,XXXX
        reader.onerror = () => reject(reader.error || new Error("Failed to read file"));
        reader.readAsDataURL(file);
      });

      const token = localStorage.getItem("token");

      // Sends the base64 file to the API endpoint for document upload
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

  // Returns the upload function and uploading state
  return { upload, uploading };
}
