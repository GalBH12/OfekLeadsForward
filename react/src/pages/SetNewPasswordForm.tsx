import React, { useState } from "react";

// Props for the SetNewPasswordForm component
interface SetNewPasswordFormProps {
  onGoToLogin?: () => void; // Callback to go to login page
}

const SetNewPasswordForm: React.FC<SetNewPasswordFormProps> = ({ onGoToLogin }) => {
  // State for email input
  const [email, setEmail] = useState("");
  // State for reset code input
  const [code, setCode] = useState("");
  // State for new password input
  const [password, setPassword] = useState("");
  // State for error message
  const [error, setError] = useState("");
  // State for success message
  const [success, setSuccess] = useState("");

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
    try {
      // Send request to server to reset password with code
      const res = await fetch("http://192.168.1.201:3001/api/reset-password-with-code", {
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
    }
  };

  return (
    <form onSubmit={handleSubmit} style={{ maxWidth: 400, margin: "auto", direction: "rtl" }}>
      <h2>הגדרת סיסמה חדשה עם קוד</h2>
      {/* Email input */}
      <input
        name="email"
        type="email"
        placeholder="אימייל"
        value={email}
        onChange={e => setEmail(e.target.value)}
        required
      /><br />
      {/* Reset code input */}
      <input
        name="code"
        type="text"
        placeholder="קוד איפוס"
        value={code}
        onChange={e => setCode(e.target.value)}
        required
      /><br />
      {/* New password input */}
      <input
        name="password"
        type="password"
        placeholder="סיסמה חדשה"
        value={password}
        onChange={e => setPassword(e.target.value)}
        required
      /><br />
      {/* Submit button */}
      <button type="submit">שנה סיסמה</button>
      {/* Error message */}
      {error && <div style={{ color: "red" }}>{error}</div>}
      {/* Success message */}
      {success && <div style={{ color: "green" }}>{success}</div>}
    </form>
  );
};

export default SetNewPasswordForm;