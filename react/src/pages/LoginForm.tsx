/**
 * LoginForm Component
 * -----------------------------------------------------
 * Renders the login form for user authentication.
 * Handles input for email/username and password, including password visibility toggle.
 * Validates input using yup schema before submitting.
 * Sends login request to the API and manages loading, error, and success states.
 * Stores authentication token in localStorage on successful login.
 * Supports navigation to registration and password reset via callbacks.
 */

import React, { useState } from "react";
import * as yup from "yup";
import "../styles/RegisterForm.css";
import { AiOutlineEye, AiOutlineEyeInvisible } from "react-icons/ai";

interface LoginFormProps {
  onLoginSuccess?: () => void;
  onForgotPassword?: () => void;
  onGoToRegister?: () => void;
}

const LoginForm: React.FC<LoginFormProps> = ({ onLoginSuccess, onForgotPassword, onGoToRegister }) => {
  // State for form fields
  const [form, setForm] = useState({
    emailOrUsername: "",
    password: ""
  });
  // State for error message
  const [error, setError] = useState("");
  // State for success message
  const [success, setSuccess] = useState("");
  // State for loading indicator
  const [isLoading, setIsLoading] = useState(false);
  // State for password visibility toggle
  const [showPassword, setShowPassword] = useState(false);

  // Handles input changes for form fields
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  // Validation schema for login form
  const schema = yup.object().shape({
    emailOrUsername: yup.string().required("יש להזין אימייל או שם משתמש"),
    password: yup
      .string()
      .min(6, "הסיסמה חייבת להיות לפחות 6 תווים")
      .required("יש להזין סיסמה")
  });

  // Handles form submission and login logic
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    try {
      await schema.validate(form);
      setIsLoading(true);

      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
        credentials: "include"
      });

      // הגנה מפני קבלת קובץ HTML מה-Hosting בזמן שהבקאנד מתעורר (Cold Start)
      const contentType = res.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
        setError("השרת מתעורר כעת, אנא נסה ללחוץ שוב על כפתור הכניסה בעוד מספר שניות");
        return;
      }

      if (!res.ok) {
        let errorMsg = "שגיאה בהתחברות";
        try {
          const data = await res.json();
          errorMsg = data.message || data.error || errorMsg;
        } catch {}
        setError(errorMsg);
        return;
      }

      const data = await res.json();

      if (!data.token) {
        setError("לא התקבל טוקן מהשרת");
        return;
      }

      // Stores the authentication token in localStorage
      localStorage.setItem("token", data.token);
      if (data.user) localStorage.setItem("user", JSON.stringify(data.user));
      setSuccess("התחברת בהצלחה!");

      // Calls the parent callback on successful login
      if (onLoginSuccess) {
        onLoginSuccess();
      }
    } catch (err: any) {
      setError(err.message || "שגיאה לא צפויה");
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Renders the login form UI, including input fields, password toggle,
   * loading indicator, error/success messages, and navigation links.
   */
  return (
    <div className="register-form-container">
      <form onSubmit={handleSubmit}>
        <h2 className="register-form-title">כניסה</h2>

        <input
          className="register-form-input"
          name="emailOrUsername"
          placeholder="אימייל או שם משתמש"
          value={form.emailOrUsername}
          onChange={handleChange}
          required
          disabled={isLoading}
        />

        <div className="register-form-password-container" style={{ position: "relative" }}>
          <input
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

        <div
          className={`register-form-link ${isLoading ? "disabled" : ""}`}
          onClick={isLoading ? undefined : onGoToRegister}
        >
          אין לך משתמש? לחץ כאן
        </div>

        <div
          className={`register-form-link ${isLoading ? "disabled" : ""}`}
          onClick={isLoading ? undefined : onForgotPassword}
        >
          שכחת סיסמה? לחץ כאן
        </div>

        {isLoading && (
          <div className="loading-indicator">
            <div className="spinner"></div>
            <span>מתחבר...</span>
          </div>
        )}

        <button className="register-form-button" type="submit" disabled={isLoading}>
          {isLoading ? "מתחבר..." : "כניסה"}
        </button>

        {error && <div className="register-form-error">{error}</div>}
        {success && <div className="register-form-success">{success}</div>}
      </form>
    </div>
  );
};

export default LoginForm;
