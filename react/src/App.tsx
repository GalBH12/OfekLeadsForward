import React, { useState, useEffect } from "react";
import StartPage from "./pages/StartPage";
import AuthFlow from "./lib/AuthFlow";
import MotivationForm from "./pages/MotivationForm";
import SidebarOriginal from "./pages/sidebar";
const Sidebar: any = SidebarOriginal;
import UnitProfilesPage from "./pages/UnitProfilesPage";
import ArticlesManagement from "./pages/ArticlesManagement";
import UserProfileCard from "./pages/UserProfileCard";
import BookPage from "./pages/BookPage"; // Add this import

// MotivationalMessage component (inlined to avoid missing module)

type UserProfile = {
  _id: string;
  id: string;
  nickname: string;
  displayName: string;
  email: string;
  role: string;
  motivationCompleted?: boolean;
  unitId?: string;
  gender?: string;
};

const HomeHeader = () => (
  <>
    <img
      src="/logo.png"
      alt="לוגו האפליקציה"
      style={{ width: 512, marginBottom: 0, display: "block", marginLeft: "auto", marginRight: "auto" }}
    />
    <h1>ברוכים הבאים למפק"ד!</h1>
    <p>האפליקציה שעוזרת לך ולמפקד/ת שלך להכין אותך לקק"ץ.</p>
  </>
);

const App: React.FC = () => {
  const [loggedIn, setLoggedIn] = useState(false);
  const [showMotivationForm, setShowMotivationForm] = useState(false);
  const [showProfilePage, setShowProfilePage] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [showStartPage, setShowStartPage] = useState(false);
  const [showUnitProfilesPage, setShowUnitProfilesPage] = useState(false);
  const [showArticlesManagement, setShowArticlesManagement] = useState(false);
  const [showBookPage, setShowBookPage] = useState(false); // Add this line
  const [loading, setLoading] = useState(true);

  // איחוד שני ה-useEffect לאחד - זו הבעיה!
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (token) {
      fetch("/api/me", {
        headers: { Authorization: `Bearer ${token}` }
      })
        .then(res => res.json())
        .then(user => {
          setProfile(user);

          // בדיקה אם חייל שלא השלים מוטיבציה
          if (user.role === "soldier" && !user.motivationCompleted) {
            setShowMotivationForm(true);
            setLoggedIn(false);
          } else {
            setLoggedIn(true);
          }

          setLoading(false);
        })
        .catch(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("token");
    setLoggedIn(false);
    setShowMotivationForm(false);
    setShowProfilePage(false);
    setShowStartPage(false);
    setShowUnitProfilesPage(false);
    setShowArticlesManagement(false);
    setShowBookPage(false); // Add this line
    setProfile(null);
  };

  const handleMotivationalSubmit = () => {
    setShowMotivationForm(false);
    setLoggedIn(true);
    // עדכן את ה-profile state
    if (profile) {
      setProfile({ ...profile, motivationCompleted: true });
    }
  };

  if (loading) {
    return <div>טוען...</div>;
  }

  return (
    <>
      {(loggedIn || showProfilePage || showUnitProfilesPage || showArticlesManagement || showBookPage) && (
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
            setShowArticlesManagement(false);
            setShowBookPage(false);
          }}
          onShowUnitProfiles={
            profile?.role === "commander" || profile?.role === "admin"
              ? () => {
                  setShowUnitProfilesPage(true);
                  setShowProfilePage(false);
                }
              : undefined
          }
          onShowArticles={profile?.role === "admin" ? () => {
            setShowArticlesManagement(true);
            setShowProfilePage(false);
            setShowUnitProfilesPage(false);
          } : undefined}
          onShowBookPage={() => {
            console.log("Book button clicked");
            setShowBookPage(true);
            setShowProfilePage(false);
            setShowUnitProfilesPage(false);
            setShowArticlesManagement(false);
            setShowStartPage(false);
          }}
        />
      )}

      {showBookPage ? (
        <BookPage />
      ) : showProfilePage && profile ? (
        <UserProfileCard
          profile={profile}
          onClose={() => setShowProfilePage(false)}
          onLogout={handleLogout}
        />
      ) : showUnitProfilesPage && profile?.unitId ? (
        <UnitProfilesPage unitId={profile.unitId} isAdmin={profile?.role === "admin"} />
      ) : showArticlesManagement && profile?.role === "admin" ? (
        <ArticlesManagement />
      ) : showMotivationForm ? (
        <>
          <HomeHeader />
          <MotivationForm onSuccess={handleMotivationalSubmit} />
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
        </>
      ) : (
        <>
          <HomeHeader />
          <AuthFlow onLoginSuccess={() => {
            // לאחר login מוצלח, טען את הפרופיל מחדש
            const token = localStorage.getItem("token");
            fetch("/api/me", {
              headers: { Authorization: `Bearer ${token}` }
            })
              .then(res => res.json())
              .then(user => {
                setProfile(user);
                if (user.role === "soldier" && !user.motivationCompleted) {
                  setShowMotivationForm(true);
                } else {
                  setLoggedIn(true);
                }
              });
          }} />
        </>
      )}
    </>
  );
};

export default App;