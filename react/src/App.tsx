import React, { useState, useEffect } from "react";
import RegisterForm from "./pages/RegisterForm";
import LoginForm from "./pages/LoginForm";
import ResetPasswordForm from "./pages/ResetPasswordForm";
import StartPage from "./pages/StartPage";
import SetNewPasswordForm from "./pages/SetNewPasswordForm";
import MotivationForm from "./pages/MotivationForm";

// HomeHeader component displays the app logo and welcome message
const HomeHeader = () => (
  <>
    {/* App logo */}
    <img
      src="/logo.png"
      alt="לוגו האפליקציה"
      style={{ width: 120, marginBottom: 24, display: "block", marginLeft: "auto", marginRight: "auto" }}
    />
    {/* Welcome title */}
    <h1>ברוכים הבאים למפק"ד!</h1>
    {/* Welcome description */}
    <p>האפליקציה שעוזרת לך ולמפקדת שלך להכין אותך לקק"ץ.</p>
  </>
);

// Main App component
const App: React.FC = () => {
  // State to control which form/page is shown
  const [showLogin, setShowLogin] = useState(false); // Show login form
  const [showReset, setShowReset] = useState(false); // Show reset password form
  const [showSetNewPassword, setShowSetNewPassword] = useState(false); // Show set new password form
  const [loggedIn, setLoggedIn] = useState(false); // User login state
  const [selectedNickname, setSelectedNickname] = useState<string>(""); // Selected user nickname
  const [showMotivationForm, setShowMotivationForm] = useState(false);

  // Check for token on app load
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (token) {
      setLoggedIn(true);
    }
  }, []);

  // Function to show profile page
  const goToProfile = (nickname: string) => {
    setSelectedNickname(nickname);
  };

  // Function to log out and clear token
  const handleLogout = () => {
    setLoggedIn(false);
    localStorage.removeItem("token"); // Remove token from localStorage
  };

  // If user is logged in, show the StartPage
  if (loggedIn) {
    return (
      <StartPage
        displayName={selectedNickname}
        onLogout={handleLogout}
        onShowProfile={goToProfile}
      />
    );
  }

  // Show registration, login, reset password, set new password, or motivation form
  return (
    <div style={{ textAlign: "center", padding: "2rem", position: "relative" }}>
      <HomeHeader />
      {showSetNewPassword ? (
        <SetNewPasswordForm
          onGoToLogin={() => {
            setShowLogin(true);
            setShowSetNewPassword(false);
          }}
        />
      ) : showReset ? (
        <ResetPasswordForm
          onGoToSetNewPassword={() => {
            setShowSetNewPassword(true);
            setShowReset(false);
          }}
          onGoToLogin={() => {
            setShowLogin(true);
            setShowReset(false);
          }}
        />
      ) : showMotivationForm ? (
        // Show motivation form after registration
        <MotivationForm
          onSuccess={() => {
            setShowMotivationForm(false);
            setShowLogin(true); // Now allow login
          }}
        />
      ) : !showLogin ? (
        // Show registration form
        <RegisterForm
          onGoToLogin={() => setShowLogin(true)}
          onRegisterSuccess={() => setShowMotivationForm(true)} // Show motivation form after registration
        />
      ) : (
        // Show login form
        <LoginForm
          onLoginSuccess={() => setLoggedIn(true)}
          onForgotPassword={() => setShowReset(true)}
          onGoToRegister={() => setShowLogin(false)}
        />
      )}
    </div>
  );
};

export default App;