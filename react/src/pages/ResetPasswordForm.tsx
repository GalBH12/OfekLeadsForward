/**
 * ResetPasswordForm Component
 * -----------------------------------------------------
 * Renders the password reset form for users who forgot their password.
 * Collects the user's email address and validates its format.
 * Sends a password reset request to the API and manages loading, error, and success states.
 * Displays feedback messages based on the result of the request.
 * Supports navigation to set a new password or return to the login page via callbacks.
 */

import React, { useState } from "react";
import "../styles/RegisterForm.css";

// Props for the ResetPasswordForm component
interface ResetPasswordFormProps {
  onGoToSetNewPassword?: (email: string) => void;
  onGoToLogin?: () => void;
}

const ResetPasswordForm: React.FC<ResetPasswordFormProps> = ({
  onGoToSetNewPassword,
  onGoToLogin,
}) => {
  // State for email input
  const [email, setEmail] = useState("");
  // State for error message
  const [error, setError] = useState("");
  // State for success message
  const [success, setSuccess] = useState("");
  // State for loading indicator
  const [isLoading, setIsLoading] = useState(false);

  // Handles form submission and sends password reset request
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
        // Ignore if response is not valid JSON
      }

      if (!res.ok) {
        setError(data.error || data.message || "שגיאה בשליחת מייל");
        return;
      }

      // Successful request
      setSuccess(data.message || "נשלח קוד לאיפוס סיסמה אם המשתמש קיים");

      setTimeout(() => {
        if (onGoToSetNewPassword) onGoToSetNewPassword(email.trim().toLowerCase());
      }, 1200);
    } catch {
      setError("שגיאת רשת");
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Renders the reset password form UI, including email input,
   * loading indicator, feedback messages, and navigation links.
   */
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

        {/* Loading indicator */}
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

        {/* Error message */}
        {error && <div className="register-form-error">{error}</div>}

        {/* Success message */}
        {success && <div className="register-form-success">{success}</div>}
      </form>
    </div>
  );
};

export default ResetPasswordForm;
