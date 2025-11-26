// src/lib/AuthFlow.tsx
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
  const [step, setStep] = useState<
    "register" | "login" | "motivation" | "done" | "reset" | "setNewPassword"
  >("register");

  const handleRegisterSuccess = (role: string) => {
    if (role === "commander") {
      setStep("done");
    } else {
      setStep("motivation");
    }
  };

  useEffect(() => {
    if (step === "done") {
      const timer = setTimeout(() => setStep("login"), 2000);
      return () => clearTimeout(timer);
    }
  }, [step]);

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
