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
  const [form, setForm] = useState({
    emailOrUsername: "",
    password: ""
  });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const schema = yup.object().shape({
    emailOrUsername: yup.string().required("יש להזין אימייל או שם משתמש"),
    password: yup
      .string()
      .min(6, "הסיסמה חייבת להיות לפחות 6 תווים")
      .required("יש להזין סיסמה")
  });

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

      if (!res.ok) {
        let errorMsg = "שגיאה בהתחברות";
        const contentType = res.headers.get("content-type");
        if (contentType && contentType.includes("application/json")) {
          try {
            const data = await res.json();
            errorMsg = data.message || data.error || errorMsg;
          } catch {}
        }
        setError(errorMsg);
        return;
      }

      const data = await res.json();

      if (!data.token) {
        setError("לא התקבל טוקן מהשרת");
        return;
      }

      // ✅ שומרים את הטוקן
      localStorage.setItem("token", data.token);
      setSuccess("התחברת בהצלחה!");

      // ✅ פה מודיעים להורה "התחברתי" – והוא מעביר אותך ל-StartPage
      if (onLoginSuccess) {
        onLoginSuccess();
      }
    } catch (err: any) {
      setError(err.message || "שגיאה לא צפויה");
    } finally {
      setIsLoading(false);
    }
  };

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
