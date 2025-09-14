import { useState } from "react";
import RegisterForm from "../pages/RegisterForm";
import MotivationForm from "../pages/MotivationForm";
import LoginForm from "../pages/LoginForm";

const AuthFlow = () => {
    const [step, setStep] = useState<"register" | "login" | "motivation" | "done">("register");

    // When registration is successful, show motivation form
    const handleRegisterSuccess = () => setStep("motivation");

    // When motivation form is submitted, allow navigation
    const handleMotivationSuccess = () => setStep("done");

    return (
        <>
            {step === "register" && (
                <RegisterForm onGoToLogin={handleRegisterSuccess} onRegisterSuccess={function (): void {
                    throw new Error("Function not implemented.");
                } } />
            )}
            {step === "login" && (
                <LoginForm
                    onLoginSuccess={() => setStep("motivation")}
                    onGoToRegister={() => setStep("register")}
                />
            )}
            {step === "motivation" && (
                <MotivationForm onSuccess={handleMotivationSuccess} />
            )}
            {step === "done" && (
                <div>ההרשמה הושלמה! אפשר להמשיך לאפליקציה.</div>
            )}
        </>
    );
};

export default AuthFlow;