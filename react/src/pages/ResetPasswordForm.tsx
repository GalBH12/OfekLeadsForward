import React, { useState } from "react";

// Props for the ResetPasswordForm component
interface ResetPasswordFormProps {
  onGoToSetNewPassword?: () => void; // Callback to go to set new password page
  onGoToLogin?: () => void;          // Callback to go to login page
}

const ResetPasswordForm: React.FC<ResetPasswordFormProps> = ({ onGoToSetNewPassword, onGoToLogin }) => {
  // State for email input
  const [email, setEmail] = useState("");
  // State for error message
  const [error, setError] = useState("");
  // State for success message
  const [success, setSuccess] = useState("");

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
    try {
      // Send request to server for password reset
      const res = await fetch("/api/request-reset-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (!res.ok) {
        // Handle error response
        const data = await res.json();
        setError(data.message || "שגיאה בשליחת מייל");
        return;
      }
      // Handle successful request
      setSuccess("נשלח מייל לאיפוס סיסמה אם המשתמש קיים");
      setTimeout(() => {
        onGoToSetNewPassword && onGoToSetNewPassword();
      }, 1000);
    } catch {
      setError("שגיאת רשת");
    }
  };

  return (
    <form onSubmit={handleSubmit} style={{ maxWidth: 400, margin: "auto", direction: "rtl" }}>
      <h2>איפוס סיסמה</h2>
      {/* Email input */}
      <input
        name="email"
        type="email"
        placeholder="אימייל"
        value={email}
        onChange={event => setEmail(event.target.value)}
        required
      /><br />
      {/* Link to login page */}
      <div style={{ margin: "10px 0" }}>
        <span onClick={onGoToLogin}>
          יש לך משתמש? לחץ כאן
        </span>
      </div>
      {/* Submit button */}
      <button type="submit">שלח מייל איפוס</button>
      {/* Error message */}
      {error && <div style={{ color: "red" }}>{error}</div>}
      {/* Success message */}
      {success && <div style={{ color: "green" }}>{success}</div>}
    </form>
  );
};

export default ResetPasswordForm;
