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
      const formData = new FormData();
      formData.append("file", file);
      formData.append("filename", filename);

      const token = localStorage.getItem("token");
      const res = await fetch(`/api/soldier/${soldierId}/upload/${type}`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });

      if (!res.ok) {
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