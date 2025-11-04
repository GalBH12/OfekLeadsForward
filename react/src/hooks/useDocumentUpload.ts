import { useState } from "react";

export default function useDocumentUpload() {
    const [uploading, setUploading] = useState<Record<string, boolean>>({});

    const normalizeUrl = (soldierId: string, returnedUrl: string | undefined, type: "hod" | "interview") => {
        if (returnedUrl && (returnedUrl.startsWith("/") || /^https?:\/\//.test(returnedUrl))) return returnedUrl;
        return `/api/soldier/${soldierId}/documents/${type}`;
    };

    const upload = async (soldierId: string, file: File, type: "hod" | "interview", filename?: string) => {
        setUploading(previousUploading => ({ ...previousUploading, [type]: true }));
        try {
            const token = localStorage.getItem("token") || "";
            const form = new FormData();
            form.append("file", file);
            form.append("type", type);
            if (filename) form.append("filename", filename);

            const response = await fetch(`/api/soldier/${soldierId}/documents`, {
                method: "POST",
                headers: token ? { Authorization: `Bearer ${token}` } : undefined,
                body: form
            });

            if (!response.ok) {
                const text = await response.text().catch(() => "");
                throw new Error(`upload failed ${response.status} ${text}`);
            }

            const data = await response.json().catch(() => ({}));
            const normalizedUrl = normalizeUrl(soldierId, data?.url, type);
            const finalFilename = data?.filename || filename || file.name;
            return { filename: finalFilename, url: normalizedUrl };
        } finally {
            setUploading(previousUploading => ({ ...previousUploading, [type]: false }));
        }
    };

    return { upload, uploading };
}