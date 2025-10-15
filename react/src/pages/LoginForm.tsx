import React, { useState } from "react";
import * as yup from "yup";

// Props for the LoginForm component
interface LoginFormProps {
  onLoginSuccess?: () => void;    // Callback after successful login
  onForgotPassword?: () => void;  // Callback for forgot password action
  onGoToRegister?: () => void;    // Callback to go to registration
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

  // Handle input field changes
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  // Validation schema for the form
  const schema = yup.object().shape({
    emailOrUsername: yup.string().required("יש להזין אימייל או שם משתמש"),
    password: yup.string().min(6, "הסיסמה חייבת להיות לפחות 6 תווים").required("יש להזין סיסמה")
  });

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    try {
      // Validate form fields
      await schema.validate(form);
      // Send login request to server
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
        credentials: "include"
      });
      if (!res.ok) {
        // Handle error response
        let errorMsg = "שגיאה בהתחברות";
        const contentType = res.headers.get("content-type");
        let data = null;
        if (contentType && contentType.includes("application/json")) {
          try {
            data = await res.json();
            errorMsg = data.message || data.error || errorMsg;
          } catch {
            // Invalid or empty body
          }
        }
        setError(errorMsg);
        return;
      }
      // Handle successful login
      const data = await res.json();
      if (data.token) {
        localStorage.setItem("token", data.token);
        window.location.reload();
        return;
      }
      setSuccess("התחברת בהצלחה!");
      if (onLoginSuccess) {
        onLoginSuccess();
      }
    } catch (err: any) {
      // Handle validation errors
      setError(err.message);
    }
  };

  return (
    <form onSubmit={handleSubmit} style={{ maxWidth: 400, margin: "auto", direction: "rtl" }}>
      <h2>כניסה</h2>
      {/* Email or username input */}
      <input name="emailOrUsername" placeholder="אימייל או שם משתמש" value={form.emailOrUsername} onChange={handleChange} required /><br />
      {/* Password input */}
      <input name="password" type="password" placeholder="סיסמה" value={form.password} onChange={handleChange} required /><br />
      {/* Link to registration */}
      <div style={{ margin: "10px 0"}}>
        <span onClick={onGoToRegister}>אין לך משתמש? לחץ כאן</span>
      </div>
      {/* Link for forgot password */}
      <div style={{ margin: "10px 0" }}>
        <span onClick={onForgotPassword}>שכחת סיסמה? לחץ כאן</span>
      </div>
      {/* Submit button */}
      <button type="submit">כניסה</button>
      {/* Error message */}
      {error && <div style={{ color: "red" }}>{error}</div>}
      {/* Success message */}
      {success && <div style={{ color: "green" }}>{success}</div>}
    </form>
  );
};

export default LoginForm;
