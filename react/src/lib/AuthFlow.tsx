/**
 * AuthFlow Component
 * -----------------------------------------------------
 * Manages the authentication flow for the app, including registration, login, motivation form, and password reset.
 * Handles navigation between different authentication steps using local state.
 * Supports registration for commanders and regular users, showing motivation form for non-commanders.
 * Displays feedback and transitions between steps, including automatic redirect after registration.
 */

import { useState, useEffect } from "react";
import RegisterForm from "../pages/RegisterForm";
import MotivationForm from "../pages/MotivationForm";
import LoginForm from "../pages/LoginForm";
import ResetPasswordForm from "../pages/ResetPasswordForm";
import SetNewPasswordForm from "../pages/SetNewPasswordForm";

interface AuthFlowProps {
  onLoginSuccess: () => void;
}

const AuthFlow: React.FC<AuthFlowProps> = ({ onLoginSuccess }) => {
  // State for current authentication step
  const [step, setStep] = useState<
    "register" | "login" | "motivation" | "done" | "reset" | "setNewPassword"
  >("login");

  // Handles successful registration and determines next step based on user role
  const handleRegisterSuccess = (role: string) => {
    if (role === "commander") {
      setStep("done");
    } else {
      setStep("motivation");
    }
  };

  // Automatically transitions from "done" to "login" after a short delay
  useEffect(() => {
    if (step === "done") {
      const timer = setTimeout(() => setStep("login"), 2000);
      return () => clearTimeout(timer);
    }
  }, [step]);

  /**
   * Renders the appropriate authentication form or feedback message based on the current step.
   */
  return (
    <>
      {step === "register" && (
        <RegisterForm
          onGoToLogin={() => setStep("login")}
          onRegisterSuccess={handleRegisterSuccess}
          onLoginSuccess={onLoginSuccess}
        />
      )}

      {step === "login" && (
        <LoginForm
          onLoginSuccess={onLoginSuccess}
          onGoToRegister={() => setStep("register")}
          onForgotPassword={() => setStep("reset")}
        />
      )}

      {step === "motivation" && (
        <MotivationForm onSuccess={() => setStep("login")} />
      )}

      {step === "reset" && (
        <ResetPasswordForm
          onGoToLogin={() => setStep("login")}
          onGoToSetNewPassword={() => setStep("setNewPassword")}
        />
      )}

      {step === "setNewPassword" && (
        <SetNewPasswordForm onGoToLogin={() => setStep("login")} />
      )}

      {step === "done" && (
        <div>
          ההרשמה הושלמה! אפשר להמשיך לאפליקציה.
          <br />
          <span style={{ fontSize: "0.9em", color: "#888" }}>
            מעביר אותך למסך התחברות...
          </span>
        </div>
      )}
    </>
  );
};

export default AuthFlow;
