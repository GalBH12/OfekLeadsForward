import React, { useState } from "react";
import "../styles/RegisterForm.css";

// Props for the ResetPasswordForm component
interface ResetPasswordFormProps {
  onGoToSetNewPassword?: () => void;
  onGoToLogin?: () => void;
}

const ResetPasswordForm: React.FC<ResetPasswordFormProps> = ({ onGoToSetNewPassword, onGoToLogin }) => {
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
          name="email"
          type="email"
          placeholder="אימייל"
          value={email}
          onChange={event => setEmail(event.target.value)}
          required
          disabled={isLoading}
        />
        
        {/* Link to login page */}
        <div 
          className={`register-form-link ${isLoading ? 'disabled' : ''}`}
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
        <button className="register-form-button" type="submit" disabled={isLoading}>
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
