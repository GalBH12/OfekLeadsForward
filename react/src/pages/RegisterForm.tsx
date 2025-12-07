/**
 * RegisterForm Component
 * -----------------------------------------------------
 * Renders the registration form for new users.
 * Collects user details including email, username, password, display name, unit, gender, and role.
 * Handles input changes and validates required fields before submission.
 * Performs basic email and password validation.
 * Sends registration request to the API and manages loading, error, and success states.
 * Stores authentication token in localStorage on successful registration.
 * Supports navigation to login and triggers callbacks on registration or login success.
 * Displays loading indicator and feedback messages during the registration process.
 */

import React, { useState, useEffect } from "react";
import { AiOutlineEye, AiOutlineEyeInvisible } from "react-icons/ai";
import "../styles/RegisterForm.css";

// Props for the RegisterForm component
interface RegisterFormProps {
  onGoToLogin: () => void;
  onRegisterSuccess: (role: string) => void;
  onLoginSuccess?: () => void;
}

const RegisterForm: React.FC<RegisterFormProps> = ({
  onGoToLogin,
  onRegisterSuccess,
  onLoginSuccess,
}) => {
  // State for form fields
  const [form, setForm] = useState({
    email: "",
    username: "",
    password: "",
    displayName: "",
    unitId: "",
    gender: "",
    role: "",
  });

  // State for error message
  const [error, setError] = useState("");
  // State for success message
  const [success, setSuccess] = useState("");
  // State for loading
  const [isLoading, setIsLoading] = useState(false);
  // State for password visibility toggle
  const [showPassword, setShowPassword] = useState(false);
  // State for animated loading dots
  const [loadingDots, setLoadingDots] = useState(1);

  // Handle input field changes
  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setForm({ ...form, [event.target.name]: event.target.value });
  };

  // Helper to convert response payload to safe string
  const toMessage = (payload: any, status: number) => {
    if (!payload) return `שגיאה: ${status}`;
    if (typeof payload === "string") return payload;
    if (payload.message) return payload.message;
    if (payload.error)
      return typeof payload.error === "string"
        ? payload.error
        : JSON.stringify(payload.error);
    if (payload.errors) return JSON.stringify(payload.errors);
    return JSON.stringify(payload);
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

    setIsLoading(true);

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

      if (!res.ok) {
        console.error("Register failed:", res.status, data);
        setError(toMessage(data, res.status));
        return;
      }

      // Stores authentication token in localStorage on success
      if (data?.token) {
        localStorage.setItem("token", data.token);
      }

      setSuccess("נרשמת בהצלחה!");

      // Calls login success callback if provided
      if (onLoginSuccess) {
        onLoginSuccess();
      }

      // Passes user role to parent on registration success
      setTimeout(() => onRegisterSuccess(data?.user?.role || ""), 1200);
    } catch (err) {
      console.error("Network/register error:", err);
      setError("שגיאת רשת");
    } finally {
      setIsLoading(false);
    }
  };

  // Animates loading dots while loading
  useEffect(() => {
    if (!isLoading) return;
    const interval = setInterval(() => {
      setLoadingDots((prev) => (prev < 3 ? prev + 1 : 1));
    }, 500);
    return () => clearInterval(interval);
  }, [isLoading]);

  /**
   * Renders the registration form UI, including input fields,
   * password visibility toggle, gender and role selection,
   * loading indicator, and feedback messages.
   */
  return (
    <div className="register-form-container">
      <form onSubmit={handleSubmit}>
        <h2 className="register-form-title">הרשמה</h2>

        <input
          id="email"
          className="register-form-input"
          name="email"
          type="email"
          placeholder="אימייל"
          value={form.email}
          onChange={handleChange}
          required
          disabled={isLoading}
        />

        <input
          id="username"
          className="register-form-input"
          name="username"
          placeholder="שם משתמש"
          value={form.username}
          onChange={handleChange}
          required
          disabled={isLoading}
        />

        <div className="register-form-password-container" style={{ position: "relative" }}>
          <input
            id="password"
            className="register-form-input"
            name="password"
            type={showPassword ? "text" : "password"}
            placeholder="סיסמה"
            value={form.password}
            onChange={handleChange}
            required
            disabled={isLoading}
            style={{ paddingLeft: 38 }}
          />
          <button
            type="button"
            className="register-form-password-toggle"
            disabled={isLoading}
            aria-label={showPassword ? "הסתר סיסמה" : "הצג סיסמה"}
            style={{
              position: "absolute",
              top: -2,
              left: 8,
              background: "none",
              outline: "none",
              boxShadow: "none",
              border: "none",
              cursor: "pointer",
              padding: 0,
              margin: 0,
              width: 24,
              height: 24,
              display: "flex",
              alignItems: "center",
              justifyContent: "center"
            }}
            onClick={() => setShowPassword(!showPassword)}
          >
            {showPassword ? <AiOutlineEyeInvisible size={22} /> : <AiOutlineEye size={22} />}
          </button>
        </div>

        <input
          id="displayName"
          className="register-form-input"
          name="displayName"
          placeholder="שם מלא"
          value={form.displayName}
          onChange={handleChange}
          required
          disabled={isLoading}
        />

        <input
          id="unitId"
          className="register-form-input"
          name="unitId"
          placeholder="מסגרת"
          value={form.unitId}
          onChange={handleChange}
          required
          disabled={isLoading}
        />

        {/* Gender selection */}
        <div className="register-form-radio-group">
          <label className="register-form-label">מין:</label>
          <label>
            <input
              type="radio"
              name="gender"
              value="זכר"
              checked={form.gender === "זכר"}
              onChange={handleChange}
              required
              disabled={isLoading}
            />
            זכר
          </label>
          <label>
            <input
              type="radio"
              name="gender"
              value="נקבה"
              checked={form.gender === "נקבה"}
              onChange={handleChange}
              disabled={isLoading}
            />
            נקבה
          </label>
        </div>

        {/* Role selection */}
        <div className="register-form-radio-group">
          <label className="register-form-label">תפקיד:</label>
          <label>
            <input
              type="radio"
              name="role"
              value="commander"
              checked={form.role === "commander"}
              onChange={handleChange}
              required
              disabled={isLoading}
            />
            מפקד/ת
          </label>
          <label>
            <input
              type="radio"
              name="role"
              value="soldier"
              checked={form.role === "soldier"}
              onChange={handleChange}
              disabled={isLoading}
            />
            חייל/ת
          </label>
        </div>

        {/* Link to login page */}
        <div
          className={`register-form-link ${isLoading ? "disabled" : ""}`}
          onClick={isLoading ? undefined : onGoToLogin}
        >
          יש לך משתמש? לחץ כאן
        </div>

        {/* Loading indicator */}
        {isLoading && (
          <div className="loading-indicator">
            <div className="spinner"></div>
            <span>רושם אותך במערכת{Array(loadingDots).fill(".")}</span>
          </div>
        )}

        {/* Submit button */}
        <button
          className="register-form-button"
          type="submit"
          disabled={isLoading}
        >
          {isLoading ? "מבצע רישום..." : "הרשמה"}
        </button>

        {/* Error message */}
        {error && <div className="register-form-error">{error}</div>}

        {/* Success message */}
        {success && <div className="register-form-success">{success}</div>}
      </form>
    </div>
  );
};

export default RegisterForm;