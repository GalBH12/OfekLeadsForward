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
import OnboardingTour, { adminSteps, profileSteps, unitProfilesSteps } from "./lib/OnboardingTour";
import type { Step } from "react-joyride";
import FeedPage from "./pages/FeedPage";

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

const AuthFlowAny: any = AuthFlow;

const HomeHeader = () => (
  <>
    <img
      src="/logo.png"
      alt="לוגו האפליקציה"
      style={{
        width: 512,
        marginBottom: 0,
        display: "block",
        marginLeft: "auto",
        marginRight: "auto",
      }}
    />
    <h1>אופ"ק</h1>
    <h3>
      <span style={{ fontSize: 30, fontWeight: 700 }}>א</span>יתור &nbsp;
      <span style={{ fontSize: 30, fontWeight: 700 }}>ו</span>עידוד &nbsp;
      <span style={{ fontSize: 30, fontWeight: 700 }}>פ</span>וטנציאל &nbsp;
      <span style={{ fontSize: 30, fontWeight: 700 }}>ק</span>צונה&nbsp;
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
  const [showProfessionalBookPage, setShowProfessionalBookPage] =
    useState(false);
  const [showChecklist, setShowChecklist] = useState(false);
  const [showUnitFeedPage, setShowUnitFeedPage] = useState(false);
  const [showTour, setShowTour] = useState(false);
  const [tourStepsOverride, setTourStepsOverride] = useState<Step[] | undefined>(undefined);

  // פונקציית עזר מרכזית לטעינת נתוני משתמש עם מנגנון ניסיון חוזר (Retry) אוטומטי במקרה של Cold Start
  const fetchUserProfile = async (token?: string, retryCount = 0): Promise<void> => {
    try {
      const res = await fetch("/api/me", {
        credentials: "include",
        headers: token && token !== "cookie-session" ? { Authorization: `Bearer ${token}` } : {},
      });

      if (res.status === 401) {
        console.warn("Auto-login: token unauthorized, clearing it");
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        setLoggedIn(false);
        setProfile(null);
        setLoading(false);
        return;
      }

      if (!res.ok) {
        throw new Error("Failed to fetch /api/me, status " + res.status);
      }

      const contentType = res.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
        if (retryCount < 3) {
          console.log(`🌐 השרת מתעורר (Cold Start)... מנסה שוב בעוד 2 שניות (ניסיון ${retryCount + 1}/3)`);
          setTimeout(() => fetchUserProfile(token, retryCount + 1), 2000);
          return;
        }
        throw new Error("Server warming up timeout, non-JSON response received.");
      }

      const user = await res.json();
      localStorage.setItem("token", "cookie-session");
      localStorage.setItem("user", JSON.stringify(user));
      console.log("Auto /api/me user loaded successfully:", user);
      setProfile(user);

      if (user.role === "soldier" && !user.motivationCompleted) {
        setShowMotivationForm(true);
        setLoggedIn(false);
      } else {
        setLoggedIn(true);
      }
      setLoading(false);
    } catch (err: any) {
      console.error("Auto-login /api/me error:", err.message || err);
      setLoading(false);
    }
  };

  // The HttpOnly cookie is the source of truth. /api/me also restores the
  // lightweight local UI cache when localStorage was cleared independently.
  useEffect(() => {
    const token = localStorage.getItem("token");
    void fetchUserProfile(token || undefined);
  }, []);

  // ✅ מדריך אוטומטי בפעם הראשונה
  useEffect(() => {
    if (!loggedIn) return;
    try {
      const seen = localStorage.getItem("ofek_onboarding_seen");
      if (!seen) {
        setTourStepsOverride(undefined);
        setShowTour(true);
      }
    } catch {}
  }, [loggedIn]);

  // שליפת התראות
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      setNotifications([]);
      return;
    }
    fetchUnseenNotifications().then(setNotifications);
  }, [loggedIn]);

  const handleLogout = () => {
    void fetch("/api/logout", { method: "POST", credentials: "include" }).catch(() => {});
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setLoggedIn(false);
    setNotifications([]);
    setShowMotivationForm(false);
    setShowProfilePage(false);
    setShowStartPage(false);
    setShowUnitProfilesPage(false);
    setShowArticlesManagement(false);
    setShowBookPage(false);
    setShowProfessionalBookPage(false);
    setShowChecklist(false);
    setShowUnitFeedPage(false);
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

  const handleTourFinish = () => {
    try {
      localStorage.setItem("ofek_onboarding_seen", "true");
    } catch {}
    setShowTour(false);
  };

  const startTourWithSteps = (steps?: Step[]) => {
    setTourStepsOverride(steps);
    setShowTour(false);
    setTimeout(() => setShowTour(true), 0);
  };

  const handleStartTour = () => {
    if (typeof window !== "undefined") {
      const anyWin = window as any;
      if (showBookPage && typeof anyWin.onStartTourBook === "function") {
        anyWin.onStartTourBook();
        return;
      }
      if (showProfessionalBookPage && typeof anyWin.onStartTourProfessional === "function") {
        anyWin.onStartTourProfessional();
        return;
      }
      if (showUnitProfilesPage && typeof (window as any).onStartTourStats === "function") {
        (window as any).onStartTourStats();
        return;
      }
    }

    const isOnHome =
      !showProfilePage &&
      !showUnitProfilesPage &&
      !showArticlesManagement &&
      !showBookPage &&
      !showProfessionalBookPage &&
      !showUnitFeedPage &&
      (loggedIn || showStartPage);

    if (isOnHome && (profile?.role === "admin" || profile?.role === "commander")) {
      startTourWithSteps(adminSteps);
      return;
    }
    if (showProfilePage && profile) {
      startTourWithSteps(profileSteps);
      return;
    }
    if (showUnitProfilesPage && profile?.unitId) {
      startTourWithSteps(unitProfilesSteps);
      return;
    }
    try {
      localStorage.removeItem("ofek_onboarding_seen");
    } catch {}
    startTourWithSteps(undefined);
  };

  if (loading) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 20, marginBottom: 12 }}>טוען נתוני משתמש...</div>
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 24,
              border: "4px solid #eee",
              borderTopColor: "#3498db",
              animation: "spin 1s linear infinite",
              margin: "0 auto",
            }}
          />
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        </div>
      </div>
    );
  }

  return (
    <>
      <OnboardingTour run={showTour} onFinish={handleTourFinish} steps={tourStepsOverride} />

      {showChecklist ? (
        <ChecklistPage onClose={() => setShowChecklist(false)} />
      ) : (
        <>
          {(loggedIn ||
            showProfilePage ||
            showUnitProfilesPage ||
            showArticlesManagement ||
            showBookPage ||
            showProfessionalBookPage ||
            showUnitFeedPage) &&
            !showBookPage &&
            !showProfessionalBookPage &&
            !showUnitFeedPage && (
            <Sidebar
              onLogout={handleLogout}
              onShowProfile={() => {
                setShowProfilePage(true);
                setShowUnitProfilesPage(false);
                setShowArticlesManagement(false);
                setShowBookPage(false);
                setShowProfessionalBookPage(false);
                setShowStartPage(false);
                setShowUnitFeedPage(false);
                const token = localStorage.getItem("token");
                if (token) fetchUserProfile(token);
              }}
              onGoHome={() => {
                setShowStartPage(true);
                setShowProfilePage(false);
                setShowUnitProfilesPage(false);
                setShowArticlesManagement(false);
                setShowBookPage(false);
                setShowProfessionalBookPage(false);
                setShowUnitFeedPage(false);
              }}
              onShowUnitProfiles={
                profile?.role === "commander" || profile?.role === "admin"
                  ? () => {
                      setShowUnitProfilesPage(true);
                      setShowProfilePage(false);
                      setShowArticlesManagement(false);
                      setShowBookPage(false);
                      setShowProfessionalBookPage(false);
                      setShowStartPage(false);
                      setShowUnitFeedPage(false);
                    }
                  : undefined
              }
              onShowArticles={
                profile?.role === "admin"
                  ? () => {
                      setShowArticlesManagement(true);
                      setShowProfilePage(false);
                      setShowUnitProfilesPage(false);
                      setShowBookPage(false);
                      setShowProfessionalBookPage(false);
                      setShowStartPage(false);
                      setShowUnitFeedPage(false);
                    }
                  : undefined
              }
              onShowBookPage={() => {
                setShowBookPage(true);
                setShowProfessionalBookPage(false);
                setShowProfilePage(false);
                setShowUnitProfilesPage(false);
                setShowArticlesManagement(false);
                setShowStartPage(false);
                setShowUnitFeedPage(false);
              }}
              onShowProfessionalBookPage={() => {
                setShowProfessionalBookPage(true);
                setShowBookPage(false);
                setShowProfilePage(false);
                setShowUnitProfilesPage(false);
                setShowArticlesManagement(false);
                setShowStartPage(false);
                setShowUnitFeedPage(false);
              }}
              onShowChecklist={() => setShowChecklist(true)}
              notificationCount={notifications.length}
              onShowNotifications={() => setShowNotificationsModal(true)}
              isAdmin={profile?.role === "admin"}
              isCommander={profile?.role === "commander"}
              onStartTour={handleStartTour}
              onShowFeedPage={() => {
                setShowUnitFeedPage(true);
                setShowStartPage(false);
                setShowProfilePage(false);
                setShowUnitProfilesPage(false);
                setShowArticlesManagement(false);
                setShowBookPage(false);
                setShowProfessionalBookPage(false);
              }}
              hideTourBtn={showUnitFeedPage}
            />
          )}

          {showBookPage ? (
            <>
              <Sidebar
                onGoHome={() => {
                  setShowBookPage(false);
                  setShowStartPage(true);
                  setShowUnitFeedPage(false);
                }}
                onShowProfile={() => {
                  setShowBookPage(false);
                  setShowProfilePage(true);
                  setShowUnitFeedPage(false);
                }}
                onShowUnitProfiles={() => {
                  setShowBookPage(false);
                  setShowUnitProfilesPage(true);
                  setShowUnitFeedPage(false);
                }}
                onLogout={handleLogout}
                onShowArticles={
                  profile?.role === "admin"
                    ? () => {
                        setShowBookPage(false);
                        setShowArticlesManagement(true);
                        setShowProfilePage(false);
                        setShowUnitProfilesPage(false);
                        setShowUnitFeedPage(false);
                      }
                    : undefined
                }
                onShowBookPage={() => {
                  setShowBookPage(true);
                  setShowProfessionalBookPage(false);
                  setShowProfilePage(false);
                  setShowUnitProfilesPage(false);
                  setShowArticlesManagement(false);
                  setShowStartPage(false);
                  setShowUnitFeedPage(false);
                }}
                onShowProfessionalBookPage={() => {
                  setShowProfessionalBookPage(true);
                  setShowBookPage(false);
                  setShowProfilePage(false);
                  setShowUnitProfilesPage(false);
                  setShowArticlesManagement(false);
                  setShowStartPage(false);
                  setShowUnitFeedPage(false);
                }}
                onShowChecklist={() => setShowChecklist(true)}
                notificationCount={notifications.length}
                onShowNotifications={() => setShowNotificationsModal(true)}
                isAdmin={profile?.role === "admin"}
                isCommander={profile?.role === "commander"}
                onStartTour={handleStartTour}
                onShowFeedPage={() => {
                  setShowUnitFeedPage(true);
                  setShowBookPage(false);
                  setShowProfessionalBookPage(false);
                  setShowProfilePage(false);
                  setShowUnitProfilesPage(false);
                  setShowArticlesManagement(false);
                  setShowStartPage(false);
                }}
                hideTourBtn={showUnitFeedPage}
              />
              <BookPagemikrahot />
            </>
          ) : showProfessionalBookPage ? (
            <>
              <Sidebar
                onGoHome={() => {
                  setShowProfessionalBookPage(false);
                  setShowStartPage(true);
                  setShowUnitFeedPage(false);
                }}
                onShowProfile={() => {
                  setShowProfessionalBookPage(false);
                  setShowProfilePage(true);
                  setShowUnitFeedPage(false);
                }}
                onShowUnitProfiles={() => {
                  setShowProfessionalBookPage(false);
                  setShowUnitProfilesPage(true);
                  setShowUnitFeedPage(false);
                }}
                onLogout={handleLogout}
                onShowArticles={
                  profile?.role === "admin"
                    ? () => {
                        setShowProfessionalBookPage(false);
                        setShowArticlesManagement(true);
                        setShowProfilePage(false);
                        setShowUnitProfilesPage(false);
                        setShowUnitFeedPage(false);
                      }
                    : undefined
                }
                onShowBookPage={() => {
                  setShowBookPage(true);
                  setShowProfessionalBookPage(false);
                  setShowProfilePage(false);
                  setShowUnitProfilesPage(false);
                  setShowArticlesManagement(false);
                  setShowStartPage(false);
                  setShowUnitFeedPage(false);
                }}
                onShowProfessionalBookPage={() => {
                  setShowProfessionalBookPage(true);
                  setShowBookPage(false);
                  setShowProfilePage(false);
                  setShowUnitProfilesPage(false);
                  setShowArticlesManagement(false);
                  setShowStartPage(false);
                  setShowUnitFeedPage(false);
                }}
                onShowChecklist={() => setShowChecklist(true)}
                notificationCount={notifications.length}
                onShowNotifications={() => setShowNotificationsModal(true)}
                isAdmin={profile?.role === "admin"}
                isCommander={profile?.role === "commander"}
                onStartTour={handleStartTour}
                onShowFeedPage={() => {
                  setShowUnitFeedPage(true);
                  setShowBookPage(false);
                  setShowProfessionalBookPage(false);
                  setShowProfilePage(false);
                  setShowUnitProfilesPage(false);
                  setShowArticlesManagement(false);
                  setShowStartPage(false);
                }}
                hideTourBtn={showUnitFeedPage}
              />
              <BookPagemiktzohi />
            </>
          ) : showProfilePage && profile ? (
            <UserProfileCard profile={profile} onClose={() => setShowProfilePage(false)} onLogout={handleLogout} />
          ) : showUnitProfilesPage && profile?.unitId ? (
            <UnitProfilesPage unitId={profile.unitId} isAdmin={profile?.role === "admin"} />
          ) : showArticlesManagement && profile?.role === "admin" ? (
            <ArticlesManagement />
          ) : showUnitFeedPage ? (
            <>
              <Sidebar
                displayName={profile?.displayName ?? ""}
                onLogout={handleLogout}
                onShowProfile={() => {
                  setShowProfilePage(true);
                  setShowUnitFeedPage(false);
                }}
                onGoHome={() => {
                  setShowStartPage(true);
                  setShowProfilePage(false);
                  setShowUnitProfilesPage(false);
                  setShowArticlesManagement(false);
                  setShowBookPage(false);
                  setShowProfessionalBookPage(false);
                  setShowUnitFeedPage(false);
                }}
                onShowUnitProfiles={
                  profile?.role === "commander" || profile?.role === "admin"
                    ? () => {
                        setShowUnitProfilesPage(true);
                        setShowProfilePage(false);
                        setShowArticlesManagement(false);
                        setShowBookPage(false);
                        setShowProfessionalBookPage(false);
                        setShowStartPage(false);
                        setShowUnitFeedPage(false);
                      }
                    : undefined
                }
                onShowArticles={
                  profile?.role === "admin"
                    ? () => {
                        setShowArticlesManagement(true);
                        setShowProfilePage(false);
                        setShowUnitProfilesPage(false);
                        setShowBookPage(false);
                        setShowProfessionalBookPage(false);
                        setShowStartPage(false);
                        setShowUnitFeedPage(false);
                      }
                    : undefined
                }
                onShowBookPage={() => {
                  setShowBookPage(true);
                  setShowProfessionalBookPage(false);
                  setShowProfilePage(false);
                  setShowUnitProfilesPage(false);
                  setShowArticlesManagement(false);
                  setShowStartPage(false);
                  setShowUnitFeedPage(false);
                }}
                onShowProfessionalBookPage={() => {
                  setShowProfessionalBookPage(true);
                  setShowBookPage(false);
                  setShowProfilePage(false);
                  setShowUnitProfilesPage(false);
                  setShowArticlesManagement(false);
                  setShowStartPage(false);
                  setShowUnitFeedPage(false);
                }}
                onShowChecklist={() => setShowChecklist(true)}
                notificationCount={notifications.length}
                onShowNotifications={() => setShowNotificationsModal(true)}
                isAdmin={profile?.role === "admin"}
                isCommander={profile?.role === "commander"}
                onStartTour={handleStartTour}
                onShowFeedPage={() => {
                  setShowUnitFeedPage(true);
                  setShowStartPage(false);
                  setShowProfilePage(false);
                  setShowUnitProfilesPage(false);
                  setShowArticlesManagement(false);
                  setShowBookPage(false);
                  setShowProfessionalBookPage(false);
                }}
                hideTourBtn={true}
              />
              <FeedPage />
            </>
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
                tourSteps={[]}
              />
            </>
          ) : (
            <>
              <HomeHeader />
              <AuthFlowAny
                onLoginSuccess={() => {
                  const token = localStorage.getItem("token");
                  try {
                    const cached = JSON.parse(localStorage.getItem("user") || "null");
                    if (cached?.id) {
                      setProfile({
                        ...cached,
                        _id: cached.id,
                        nickname: cached.username || "",
                      });
                      if (cached.role === "soldier" && !cached.motivationCompleted) {
                        setShowMotivationForm(true);
                        setLoggedIn(false);
                      } else {
                        setShowMotivationForm(false);
                        setLoggedIn(true);
                        setShowStartPage(true);
                      }
                    }
                  } catch {}
                  void fetchUserProfile(token || undefined);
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
