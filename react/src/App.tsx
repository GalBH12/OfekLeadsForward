import React, { useState, useEffect } from "react";
import StartPage from "./pages/StartPage";
import AuthFlow from "./lib/AuthFlow";
import MotivationForm from "./pages/MotivationForm"; // Import the MotivationForm component
import UserProfileCard from "./pages/UserProfileCard"; // Import the UserProfileCard component
import Sidebar from "./pages/sidebar"; // Import the Sidebar component
import UnitProfilesPage from "./pages/UnitProfilesPage"; // Import the UnitProfilesPage component
import AlternatingArticles from "./pages/AlternatingArticles"; // Import the AlternatingArticles component

// Define the UserProfile type according to your API response structure
type UserProfile = {
  _id: string;
  id: string;
  nickname: string;
  displayName: string;
  email: string;
  role: string;
  motivationCompleted?: boolean;
  unitId?: string; // Add unitId for user’s unit information
  gender?: string; // Add gender property for user’s gender information
  // Add other fields as needed
};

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
    <p>האפליקציה שעוזרת לך ולמפקד/ת שלך להכין אותך לקק"ץ.</p>
  </>
);

// Main App component
const App: React.FC = () => {
  // State to control which form/page is shown
  const [loggedIn, setLoggedIn] = useState(false); // User login state
  const [showMotivationForm, setShowMotivationForm] = useState(false); // State to control motivation form display
  const [showProfilePage, setShowProfilePage] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [showStartPage, setShowStartPage] = useState(false); // State to control start page display
  const [showUnitProfilesPage, setShowUnitProfilesPage] = useState(false); // State to control unit profiles page display
  const [loading, setLoading] = useState(true);

  // Check for token on app load
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (token) {
      fetch("/api/me", {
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

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (token) {
      fetch("/api/me", {
        headers: { Authorization: `Bearer ${token}` }
      })
        .then(res => res.json())
        .then(data => {
          setProfile(data);
          setLoggedIn(true);
          setLoading(false);
        })
        .catch(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  // Logout handler
  const handleLogout = () => {
    localStorage.removeItem("token");
    setLoggedIn(false);
    setShowMotivationForm(false);
    setShowProfilePage(false);
    setShowStartPage(false);
    setShowUnitProfilesPage(false);
  };

  if (loading) {
    return <div>טוען...</div>; // Or a spinner
  }

  // Show the appropriate component based on the state
  return (
    <>
      {(loggedIn || showProfilePage || showUnitProfilesPage) && (
        <Sidebar
          onLogout={handleLogout}
          onShowProfile={() => {
            fetch("/api/me", {
              headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
            })
              .then(res => res.json())
              .then(data => {
                setProfile(data);
                setShowProfilePage(true);
                setShowUnitProfilesPage(false);
              });
          }}
          onGoHome={() => {
            setShowStartPage(true);
            setShowProfilePage(false);
            setShowUnitProfilesPage(false);
          }}
          onShowUnitProfiles={
            profile?.role === "commander" || profile?.role === "admin"
              ? () => {
                  setShowUnitProfilesPage(true);
                  setShowProfilePage(false);
                }
              : undefined
          }
        />
      )}

      {/* Show ONLY the profile page if requested */}
      {showProfilePage && profile ? (
        <UserProfileCard
          profile={profile}
          onClose={() => setShowProfilePage(false)}
          onLogout={handleLogout}
        />
      ) : showUnitProfilesPage && profile?.unitId ? (
        <UnitProfilesPage unitId={profile.unitId} isAdmin={profile?.role === "admin"} />
      ) : showMotivationForm ? (
        <>
          <HomeHeader />
          <MotivationForm onSuccess={() => {
            setShowMotivationForm(false);
            setLoggedIn(true);
          }} />
        </>
      ) : loggedIn || showStartPage ? (
        <>
          <StartPage
            displayName={profile?.displayName ?? ""}
            onLogout={handleLogout}
            onShowProfile={() => setShowProfilePage(true)}
            gender={profile?.gender === "זכר" || profile?.gender === "נקבה" ? profile.gender : "זכר"}
            isAdmin={profile?.role === "admin"}
            isCommander={profile?.role === "commander"}
            onShowUnitProfiles={
              profile?.role === "commander" || profile?.role === "admin"
                ? () => {
                    setShowUnitProfilesPage(true);
                    setShowProfilePage(false);
                  }
                : undefined
            }
          />
          <AlternatingArticles isAdmin={profile?.role === "admin"} />
        </>
      ) : (
        <>
          <HomeHeader />
          <AuthFlow onLoginSuccess={() => setLoggedIn(true)} />
        </>
      )}
    </>
  );
};

export default App;