import React, { useState, useEffect } from "react";
import * as yup from "yup";
import "../styles/RegisterForm.css";

// Props for the LoginForm component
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

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const schema = yup.object().shape({
    emailOrUsername: yup.string().required("יש להזין אימייל או שם משתמש"),
    password: yup.string().min(6, "הסיסמה חייבת להיות לפחות 6 תווים").required("יש להזין סיסמה")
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
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (token) {
      fetch("/api/protected", {
        headers: {
          "Authorization": "Bearer " + token
        }
      })
        .then(res => res.json())
        .then(data => {
          // כאן תוכל לבדוק את התגובה
          console.log("Protected data:", data);
        })
        .catch(err => {
          console.error("Protected fetch error:", err);
        });
    }
  }, []);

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
        
        <input 
          className="register-form-input"
          name="password" 
          type="password" 
          placeholder="סיסמה" 
          value={form.password} 
          onChange={handleChange} 
          required 
          disabled={isLoading}
        />
        
        <div 
          className={`register-form-link ${isLoading ? 'disabled' : ''}`}
          onClick={isLoading ? undefined : onGoToRegister}
        >
          אין לך משתמש? לחץ כאן
        </div>
        
        <div 
          className={`register-form-link ${isLoading ? 'disabled' : ''}`}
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
