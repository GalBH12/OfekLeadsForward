import React, { useState, useEffect } from "react";
import StartPage from "./pages/StartPage";
import AuthFlow from "./lib/AuthFlow";
import MotivationForm from "./pages/MotivationForm"; // Import the MotivationForm component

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
  const [loggedIn, setLoggedIn] = useState(false); // User login state
  const [showMotivationForm, setShowMotivationForm] = useState(false); // State to control motivation form display

  // Check for token on app load
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (token) {
      fetch("http://192.168.1.201:3001/api/me", {
        headers: { Authorization: `Bearer ${token}` }
      })
        .then(res => res.json())
        .then(user => {
          if (user.role === "soldier" && !user.motivationCompleted) {
            setShowMotivationForm(true);
            setLoggedIn(false);
          } else {
            setLoggedIn(true);
          }
        });
    }
  }, []);

  // Show the appropriate component based on the state
  return (
    <>
      <HomeHeader />
      {showMotivationForm ? (
        <MotivationForm onSuccess={() => {
          setShowMotivationForm(false); // סגור את הטופס
          setLoggedIn(true);            // עבור לדף הראשי
        }} />
      ) : loggedIn ? (
        <StartPage
          displayName={""}
          onLogout={() => {
            localStorage.removeItem("token");
            setLoggedIn(false);
            setShowMotivationForm(false);
          }}
          onShowProfile={function (_nickname: string): void {
            // You can implement this or leave as is
          }}
        />
      ) : (
        <AuthFlow onLoginSuccess={() => setLoggedIn(true)} />
      )}
    </>
  );
};

export default App;