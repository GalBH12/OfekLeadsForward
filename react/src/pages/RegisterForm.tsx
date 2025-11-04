import React, { useState } from "react";

// Props for the RegisterForm component
interface RegisterFormProps {
  onGoToLogin: () => void;
  onRegisterSuccess: (role: string) => void;
}

const RegisterForm: React.FC<RegisterFormProps> = ({ onGoToLogin, onRegisterSuccess }) => {
  // State for form fields
  const [form, setForm] = useState({
    email: "",
    username: "",
    password: "",
    displayName: "",
    unitId: "",
    gender: "",
    role: ""
  });
  // State for error message
  const [error, setError] = useState("");
  // State for success message
  const [success, setSuccess] = useState("");

  // Handle input field changes
  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setForm({ ...form, [event.target.name]: event.target.value });
  };

  // Handle form submission
  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setSuccess("");
    // Basic email validation
    if (!form.email.match(/^[^@]+@[^@]+\.[^@]+$/)) {
      setError("אימייל לא תקין");
      return;
    }
    if (form.password.length < 6) {
      setError("הסיסמה חייבת להיות לפחות 6 תווים");
      return;
    }
    if (!form.username) {
      setError("יש להזין שם משתמש");
      return;
    }

    try {
      const res = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      const contentType = res.headers.get("content-type") || "";
      let data: any;
      if (contentType.includes("application/json")) {
        data = await res.json();
      } else {
        data = await res.text();
      }

      // Helper to convert response payload to safe string
      const toMessage = (payload: any, status: number) => {
        if (!payload) return `שגיאה: ${status}`;
        if (typeof payload === "string") return payload;
        if (payload.message) return payload.message;
        if (payload.error) return typeof payload.error === "string" ? payload.error : JSON.stringify(payload.error);
        // if payload contains validation errors object, try common shapes
        if (payload.errors) return JSON.stringify(payload.errors);
        return JSON.stringify(payload);
      };

      if (!res.ok) {
        console.error("Register failed:", res.status, data);
        setError(toMessage(data, res.status));
        return;
      }

      // success
      if (data?.token) localStorage.setItem("token", data.token);
      setSuccess("נרשמת בהצלחה!");
      setTimeout(() => onRegisterSuccess(data?.user?.role || ""), 1200);
    } catch (err) {
      console.error("Network/register error:", err);
      setError("שגיאת רשת");
    }
  };

  return (
    <form onSubmit={handleSubmit} style={{ maxWidth: 400, margin: "auto", direction: "rtl" }}>
      <h2>הרשמה</h2>
      {/* Email input */}
      <input name="email" type="email" placeholder="אימייל" value={form.email} onChange={handleChange} required /><br />
      {/* Username input */}
      <input name="username" placeholder="שם משתמש" value={form.username} onChange={handleChange} required /><br />
      {/* Password input */}
      <input name="password" type="password" placeholder="סיסמה" value={form.password} onChange={handleChange} required /><br />
      {/* Display name input (optional) */}
      <input name="displayName" placeholder="שם מלא" value={form.displayName} onChange={handleChange} required /><br />
      {/* Unit ID input (optional) */}
      <input name="unitId" placeholder="מסגרת" value={form.unitId} onChange={handleChange} required /><br />
      {/* Gender selection */}
      <div style={{ margin: "10px 0" }}>
        <label>מין:</label>&nbsp;
        <label>
          <input
            type="radio"
            name="gender"
            value="זכר"
            checked={form.gender === "זכר"}
            onChange={handleChange}
            required
          />
          זכר
        </label>
        <label style={{ marginRight: 10 }}>
          <input
            type="radio"
            name="gender"
            value="נקבה"
            checked={form.gender === "נקבה"}
            onChange={handleChange}
          />
          נקבה
        </label>
      </div>

      <div style={{ margin: "10px 0" }}>
        <label>תפקיד:</label>&nbsp;
        <label>
          <input
            type="radio"
            name="role"
            value="commander"
            checked={form.role === "commander"}
            onChange={handleChange}
            required
          />
          מפקד
        </label>
        <label style={{ marginRight: 10 }}>
          <input
            type="radio"
            name="role"
            value="soldier"
            checked={form.role === "soldier"}
            onChange={handleChange}
          />
          חייל
        </label>
      </div>
      {/* Link to login page */}
      <div style={{ margin: "10px 0" }}>
        <span onClick={onGoToLogin}>
          יש לך משתמש? לחץ כאן
        </span>
      </div>
      {/* Submit button */}
      <button type="submit">הרשמה</button>
      {/* Error message */}
      {error && <div style={{ color: "red" }}>{error}</div>}
      {/* Success message */}
      {success && <div style={{ color: "green" }}>{success}</div>}
    </form>
  );
};

export default RegisterForm;
