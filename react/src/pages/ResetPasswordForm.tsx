// src/pages/ResetPasswordForm.tsx
import React, { useState } from "react";
import "../styles/RegisterForm.css";

// Props for the ResetPasswordForm component
interface ResetPasswordFormProps {
  onGoToSetNewPassword?: () => void;
  onGoToLogin?: () => void;
}

const ResetPasswordForm: React.FC<ResetPasswordFormProps> = ({
  onGoToSetNewPassword,
  onGoToLogin,
}) => {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // Handle form submission
  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    // Basic email validation
    if (!email.match(/^[^@]+@[^@]+\.[^@]+$/)) {
      setError("אימייל לא תקין");
      return;
    }

    setIsLoading(true);

    try {
      // Send request to server for password reset
      const res = await fetch("/api/request-reset-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      let data: any = {};
      try {
        data = await res.json();
      } catch (e) {
        // אם אין JSON תקין – נתעלם בשקט
      }

      if (!res.ok) {
        setError(data.error || data.message || "שגיאה בשליחת מייל");
        return;
      }

      // Successful request
      setSuccess(data.message || "נשלח קוד לאיפוס סיסמה אם המשתמש קיים");

      setTimeout(() => {
        if (onGoToSetNewPassword) onGoToSetNewPassword();
      }, 1200);
    } catch {
      setError("שגיאת רשת");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="register-form-container">
      <form onSubmit={handleSubmit}>
        <h2 className="register-form-title">איפוס סיסמה</h2>

        {/* Email input */}
        <input
          className="register-form-input"
          type="email"
          placeholder="אימייל"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
          disabled={isLoading}
        />

        {/* Link to login page */}
        <div
          className={`register-form-link ${isLoading ? "disabled" : ""}`}
          onClick={isLoading ? undefined : onGoToLogin}
        >
          יש לך משתמש? לחץ כאן
        </div>

        {/* Loading */}
        {isLoading && (
          <div className="loading-indicator">
            <div className="spinner"></div>
            <span>שולח מייל...</span>
          </div>
        )}

        {/* Submit button */}
        <button
          className="register-form-button"
          type="submit"
          disabled={isLoading}
        >
          {isLoading ? "שולח..." : "שלח מייל איפוס"}
        </button>

        {/* Error */}
        {error && <div className="register-form-error">{error}</div>}

        {/* Success */}
        {success && <div className="register-form-success">{success}</div>}
      </form>
    </div>
  );
};

export default ResetPasswordForm;