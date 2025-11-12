import React, { useState } from "react";
import "../styles/RegisterForm.css";

// Props for the SetNewPasswordForm component
interface SetNewPasswordFormProps {
  onGoToLogin?: () => void;
}

const SetNewPasswordForm: React.FC<SetNewPasswordFormProps> = ({ onGoToLogin }) => {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    // Password length validation
    if (password.length < 6) {
      setError("הסיסמה חייבת להיות לפחות 6 תווים");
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
          onChange={e => setCode(e.target.value)}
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