import { useState, useEffect } from "react";
import RegisterForm from "../pages/RegisterForm";
import MotivationForm from "../pages/MotivationForm";
import LoginForm from "../pages/LoginForm";

const AuthFlow = ({ onLoginSuccess }: { onLoginSuccess: () => void }) => {
    const [step, setStep] = useState<"register" | "login" | "motivation" | "done">("register");

    const handleRegisterSuccess = (role: string) => {
        if (role === "commander") {
            setStep("done");
        } else {
            setStep("motivation");
        }
    };

    // מעבר אוטומטי ללוגין אחרי ההרשמה
    useEffect(() => {
        if (step === "done") {
            const timer = setTimeout(() => setStep("login"), 2000); // 2 שניות
            return () => clearTimeout(timer);
        }
    }, [step]);

    return (
        <>
            {step === "register" && (
                <RegisterForm
                    onGoToLogin={() => setStep("login")}
                    onRegisterSuccess={handleRegisterSuccess}
                />
            )}
            {step === "login" && (
                <LoginForm
                    onLoginSuccess={onLoginSuccess}
                    onGoToRegister={() => setStep("register")}
                />
            )}
            {step === "motivation" && (
                <MotivationForm onSuccess={() => setStep("login")} />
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