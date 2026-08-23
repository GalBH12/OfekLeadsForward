/**
 * SetNewPasswordForm Component
 * -----------------------------------------------------
 * Renders the form for setting a new password after receiving a reset code.
 * Collects the user's email, reset code, and new password.
 * Validates password length before submission.
 * Sends a request to the API to reset the password using the provided code.
 * Manages loading, error, and success states during the process.
 * Displays feedback messages and supports navigation back to the login page.
 */

import React, { useState } from "react";
import "../styles/RegisterForm.css";

// Props for the SetNewPasswordForm component
interface SetNewPasswordFormProps {
  onGoToLogin?: () => void;
  initialEmail?: string;
}

const SetNewPasswordForm: React.FC<SetNewPasswordFormProps> = ({ onGoToLogin, initialEmail = "" }) => {
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // Handles form submission and sends password reset request
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    // Password length validation
    if (password.length < 8) {
      setError("הסיסמה חייבת להיות לפחות 8 תווים");
      return;
    }
    setIsLoading(true);
    try {
      // Send request to server to reset password with code
      const res = await fetch("/api/reset-password-with-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        // Handle error response
        setError(data.error || "שגיאה בשינוי סיסמה");
        return;
      }
      // Handle successful password change
      setSuccess("הסיסמה שונתה בהצלחה!");
      setTimeout(() => {
        if (onGoToLogin) onGoToLogin();
      }, 1500);
    } catch {
      setError("שגיאת רשת");
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Renders the set new password form UI, including input fields,
   * loading indicator, feedback messages, and submit button.
   */
  return (
    <div className="register-form-container">
      <form onSubmit={handleSubmit}>
        <h2 className="register-form-title">הגדרת סיסמה חדשה</h2>

        <input
          className="register-form-input"
          name="email"
          type="email"
          placeholder="אימייל"
          value={email}
          onChange={e => setEmail(e.target.value)}
          required
          disabled={isLoading}
        />

        <input
          className="register-form-input"
          name="code"
          type="text"
          placeholder="קוד איפוס"
          value={code}
          onChange={e => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          inputMode="numeric"
          pattern="[0-9]{6}"
          required
          disabled={isLoading}
        />

        <input
          className="register-form-input"
          name="password"
          type="password"
          placeholder="סיסמה חדשה"
          value={password}
          onChange={e => setPassword(e.target.value)}
          required
          disabled={isLoading}
        />

        {isLoading && (
          <div className="loading-indicator">
            <div className="spinner"></div>
            <span>משנה סיסמה...</span>
          </div>
        )}

        <button className="register-form-button" type="submit" disabled={isLoading}>
          {isLoading ? "משנה..." : "שנה סיסמה"}
        </button>

        {error && <div className="register-form-error">{error}</div>}
        {success && <div className="register-form-success">{success}</div>}
      </form>
    </div>
  );
};

export default SetNewPasswordForm;
