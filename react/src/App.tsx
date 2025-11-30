import React, { useState, useEffect, type ReactNode } from "react";
import StartPage from "./pages/StartPage";
import AuthFlow from "./lib/AuthFlow";
import MotivationForm from "./pages/MotivationForm";
import SidebarOriginal from "./pages/sidebar";
const Sidebar: any = SidebarOriginal;
import UnitProfilesPage from "./pages/UnitProfilesPage";
import ArticlesManagement from "./pages/ArticlesManagement";
import UserProfileCard from "./pages/UserProfileCard";
import BookPagemikrahot from "./pages/BookPagemikrahot";
import NotificationsPage from "./components/NotificationsPage";
import BookPagemiktzohi from "./pages/BookPagemiktzohi";
import ChecklistPage from "./pages/SoliderChecklist";
import { fetchUnseenNotifications } from "./components/UnseenNotifications";
import OnboardingTour from "./lib/OnboardingTour"; // ✅ חדש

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

type ImportantMessage = {
  [x: string]: ReactNode;
  _id: string;
  title: string;
  content: string;
  createdAt: string;
};

// 👇 עוקף טיפוס כדי ש-TS יפסיק להתלונן על RegisterFormProps
const AuthFlowAny: any = AuthFlow;

const HomeHeader = () => (
  <>
    <img
      src="/logo.png"
      alt="לוגו האפליקציה"
      style={{ width: 512, marginBottom: 0, display: "block", marginLeft: "auto", marginRight: "auto" }}
    />
    <h1>אופ"ק</h1>
    <h3>
      <span style={{ fontSize: 30, fontWeight: 700 }}>א</span>יתור &nbsp;
      <span style={{ fontSize: 30, fontWeight: 700 }}>ו</span>עידוד &nbsp;
      <span style={{ fontSize: 30, fontWeight: 700 }}>פ</span>וטנציאל &nbsp;
      <span style={{ fontSize: 30, fontWeight: 700 }}>ק</span> צונה&nbsp;
    </h3>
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
  const [showBookPage, setShowBookPage] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState<ImportantMessage[]>([]);
  const [showNotificationsModal, setShowNotificationsModal] = useState(false);
  const [showProfessionalBookPage, setShowProfessionalBookPage] = useState(false);
  const [showChecklist, setShowChecklist] = useState(false);

  // ✅ מצב למדריך
  const [showTour, setShowTour] = useState(false);

  // ✅ אוטו-לוגין לפי הטוקן + /api/me
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      setLoading(false);
      return;
    }

    fetch("/api/me", {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(res => {
        // ⬅️ אם הטוקן לא תקף / פג תוקף
        if (res.status === 401) {
          console.warn("Auto-login: token unauthorized, clearing it");
          localStorage.removeItem("token");
          setLoggedIn(false);
          setProfile(null);
          setLoading(false);
          // נעצור כאן – לא ננסה לקרוא res.json()
          throw new Error("Unauthorized");
        }

        if (!res.ok) {
          throw new Error("Failed to fetch /api/me, status " + res.status);
        }

        return res.json();
      })
      .then(user => {
        console.log("Auto /api/me user:", user);
        setProfile(user);

        if (user.role === "soldier" && !user.motivationCompleted) {
          setShowMotivationForm(true);
          setLoggedIn(false);
        } else {
          setLoggedIn(true);
        }

        setLoading(false);
      })
      .catch(err => {
        console.error("Auto-login /api/me error:", err);
        setLoading(false);
      });
  }, []);

  // ✅ הפעלה אוטומטית של מדריך בפעם הראשונה אחרי לוגין
  useEffect(() => {
    if (!loggedIn) return;
    try {
      const seen = localStorage.getItem("ofek_onboarding_seen");
      if (!seen) {
        setShowTour(true);
      }
    } catch {}
  }, [loggedIn]);

  // Fetch notifications
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      setNotifications([]);
      return;
    }
    fetchUnseenNotifications().then(setNotifications);
  }, [loggedIn]);

  const handleLogout = () => {
    localStorage.removeItem("token");
    setLoggedIn(false);
    setNotifications([]);
    setShowMotivationForm(false);
    setShowProfilePage(false);
    setShowStartPage(false);
    setShowUnitProfilesPage(false);
    setShowArticlesManagement(false);
    setShowBookPage(false);
    setShowProfessionalBookPage(false);
    setProfile(null);
  };

  const handleMotivationalSubmit = () => {
    setShowMotivationForm(false);
    setLoggedIn(true);
    if (profile) {
      setProfile({ ...profile, motivationCompleted: true });
    }
  };

  const refreshNotifications = async () => {
    const unseen = await fetchUnseenNotifications();
    setNotifications(unseen);
  };

  // ✅ סיום מדריך
  const handleTourFinish = () => {
    try {
      localStorage.setItem("ofek_onboarding_seen", "true");
    } catch {}
    setShowTour(false);
  };

  const handleStartTour = () => {
    try {
      localStorage.removeItem("ofek_onboarding_seen");
    } catch {}
    setShowTour(false); // קודם כל false
    setTimeout(() => setShowTour(true), 100); // ואז true אחרי רגע
  };

  if (loading) {
    return (
      <div style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center"
      }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 20, marginBottom: 12 }}>טוען נתוני משתמש...</div>
          <div style={{
            width: 48,
            height: 48,
            borderRadius: 24,
            border: "4px solid #eee",
            borderTopColor: "#3498db",
            animation: "spin 1s linear infinite",
            margin: "0 auto"
          }} />
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* ✅ המדריך – תמיד קיים, רץ רק כש-showTour true */}
      <OnboardingTour run={showTour} onFinish={handleTourFinish} />

      {showChecklist ? (
        <ChecklistPage onClose={() => setShowChecklist(false)} />
      ) : (
        <>
          {(loggedIn || showProfilePage || showUnitProfilesPage || showArticlesManagement || showBookPage || showProfessionalBookPage) && (
            <Sidebar
              onLogout={handleLogout}
              onShowProfile={() => {
                setShowProfilePage(true);
                setShowUnitProfilesPage(false);
                fetch("/api/me", {
                  headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
                })
                  .then(res => res.json())
                  .then(data => setProfile(data));
              }}
              onGoHome={() => {
                setShowStartPage(true);
                setShowProfilePage(false);
                setShowUnitProfilesPage(false);
                setShowArticlesManagement(false);
                setShowBookPage(false);
                setShowProfessionalBookPage(false);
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
                setShowBookPage(true);
                setShowProfessionalBookPage(false);
                setShowProfilePage(false);
                setShowUnitProfilesPage(false);
                setShowArticlesManagement(false);
                setShowStartPage(false);
              }}
              onShowProfessionalBookPage={() => {
                setShowProfessionalBookPage(true);
                setShowBookPage(false);
                setShowProfilePage(false);
                setShowUnitProfilesPage(false);
                setShowArticlesManagement(false);
                setShowStartPage(false);
              }}
              onShowChecklist={() => setShowChecklist(true)}
              notificationCount={notifications.length}
              onShowNotifications={() => setShowNotificationsModal(true)}
              isAdmin={profile?.role === "admin"}
              isCommander={profile?.role === "commander"}
              onStartTour={handleStartTour} // ✅ כפתור מדריך גם מה־Sidebar הראשי
            />
          )}

          {showBookPage ? (
            <>
              <Sidebar
                onGoHome={() => {
                  setShowBookPage(false);
                  setShowStartPage(true);
                }}
                onShowProfile={() => {
                  setShowBookPage(false);
                  setShowProfilePage(true);
                }}
                onShowUnitProfiles={() => {
                  setShowBookPage(false);
                  setShowUnitProfilesPage(true);
                }}
                onLogout={handleLogout}
                onShowArticles={profile?.role === "admin" ? () => {
                  setShowArticlesManagement(true);
                  setShowProfilePage(false);
                  setShowUnitProfilesPage(false);
                } : undefined}
                onShowBookPage={() => {
                  setShowBookPage(true);
                  setShowProfessionalBookPage(false);
                  setShowProfilePage(false);
                  setShowUnitProfilesPage(false);
                  setShowArticlesManagement(false);
                  setShowStartPage(false);
                }}
                onShowProfessionalBookPage={() => {
                  setShowProfessionalBookPage(true);
                  setShowBookPage(false);
                  setShowProfilePage(false);
                  setShowUnitProfilesPage(false);
                  setShowArticlesManagement(false);
                  setShowStartPage(false);
                }}
                onShowChecklist={() => setShowChecklist(true)}
                notificationCount={notifications.length}
                onShowNotifications={() => setShowNotificationsModal(true)}
                isAdmin={profile?.role === "admin"}
                isCommander={profile?.role === "commander"}
                onStartTour={handleStartTour}
              />
              <BookPagemikrahot />
            </>
          ) : showProfessionalBookPage ? (
            <>
              <Sidebar
                onGoHome={() => {
                  setShowProfessionalBookPage(false);
                  setShowStartPage(true);
                }}
                onShowProfile={() => {
                  setShowProfessionalBookPage(false);
                  setShowProfilePage(true);
                }}
                onShowUnitProfiles={() => {
                  setShowProfessionalBookPage(false);
                  setShowUnitProfilesPage(true);
                }}
                onLogout={handleLogout}
                onShowArticles={profile?.role === "admin" ? () => {
                  setShowArticlesManagement(true);
                  setShowProfilePage(false);
                  setShowUnitProfilesPage(false);
                } : undefined}
                onShowBookPage={() => {
                  setShowBookPage(true);
                  setShowProfessionalBookPage(false);
                  setShowProfilePage(false);
                  setShowUnitProfilesPage(false);
                  setShowArticlesManagement(false);
                  setShowStartPage(false);
                }}
                onShowProfessionalBookPage={() => {
                  setShowProfessionalBookPage(true);
                  setShowBookPage(false);
                  setShowProfilePage(false);
                  setShowUnitProfilesPage(false);
                  setShowArticlesManagement(false);
                  setShowStartPage(false);
                }}
                onShowChecklist={() => setShowChecklist(true)}
                notificationCount={notifications.length}
                onShowNotifications={() => setShowNotificationsModal(true)}
                isAdmin={profile?.role === "admin"}
                isCommander={profile?.role === "commander"}
                onStartTour={handleStartTour} // ✅ גם פה
              />
              <BookPagemiktzohi />
            </>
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
                onShowBookPage={() => setShowBookPage(true)}
                onShowNotifications={() => setShowNotificationsModal(true)}
                onShowProfessionalBookPage={() => setShowProfessionalBookPage(true)}
                notificationCount={notifications.length}
                onShowChecklist={() => setShowChecklist(true)}
                onStartTour={handleStartTour}
              />
            </>
          ) : (
            <>
              <HomeHeader />
              <AuthFlowAny
                onLoginSuccess={() => {
                  const token = localStorage.getItem("token");
                  if (!token) return;
                  fetch("/api/me", {
                    headers: { Authorization: `Bearer ${token}` },
                  })
                    .then((res) => res.json())
                    .then((user) => {
                      setProfile(user);
                      if (user.role === "soldier" && !user.motivationCompleted) {
                        setShowMotivationForm(true);
                      } else {
                        setLoggedIn(true);
                      }
                    })
                    .catch(err => {
                      console.error("Login /api/me error:", err);
                    });
                }}
              />
            </>
          )}
        </>
      )}

      {showNotificationsModal && (
        <NotificationsPage
          onClose={() => setShowNotificationsModal(false)}
          isAdmin={profile?.role === "admin"}
          refreshNotifications={refreshNotifications}
        />
      )}
    </>
  );
};

export default App;