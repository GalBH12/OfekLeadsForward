import "../styles/base.css";
import SportTest from "./SportTest";
import { useState } from "react";
import { FaRunning, FaBook, FaBroadcastTower } from "react-icons/fa";
import AlternatingArticles from "./AlternatingArticles";

// Props for the StartPage component
interface StartPageProps {
  displayName: string; // User's display name
  onLogout: () => void; // Callback for logout action
  onShowProfile: (nickname: string) => void; // Callback to show user profile
  gender: "זכר" | "נקבה"; // Require gender prop
}

// Main StartPage component
export default function App({
  displayName,
  onLogout,
  onShowProfile,
  gender
}: StartPageProps) {
  const [showSportTest, setShowSportTest] = useState(false);
  const [showProfessionalTest, setShowProfessionalTest] = useState(false);
  const [showTheoryTest, setShowTheoryTest] = useState(false);

  return (
    <div>
      <main className="container">
        {/* Features section */}
        <section className="grid" aria-labelledby="features-title">
          <h2 className="section-title" id="features-title" style={{ gridColumn: "1 / -1" }}>כתבות</h2>
          <article style={{ gridColumn: "1 / -1" }}>
            <AlternatingArticles />
          </article>
        </section>
        {/* More features section */}
        <section className="grid2" aria-labelledby="more-features-title">
          <h2 className="section-title" id="more-features-title" style={{ gridColumn: "1 / -1" }}>מבחנים</h2>
          <article>
            <SportCard onClick={() => setShowSportTest(true)} />
          </article>
          <article>
            <Card
              title="מקצועי"
              icon={<FaBroadcastTower style={{ color: "#3498db" }} />}
              //onClick={() => setShowProfessionalTest(true)}
            />
          </article>
          <article>
            <Card
              title="עיוני"
              icon={<FaBook style={{ color: "#e67e22" }} />}
              //onClick={() => setShowTheoryTest(true)}
            />
          </article>
        </section>
        {/* Additional features section */}
        <section className="grid3" aria-labelledby="more-features-title-2">
          <h2 className="section-title" id="more-features-title-2" style={{ gridColumn: "1 / -1" }}>הודעות חשובות</h2>
          <article><Card title="שישה" /></article>
        </section>
      </main>
      {/* SportTest modal */}
      {showSportTest && (
        <Modal onClose={() => setShowSportTest(false)}>
          <SportTest gender={gender} />
        </Modal>
      )}
      {showProfessionalTest && (
        <Modal onClose={() => setShowProfessionalTest(false)}>
          {/* Replace with your ProfessionalTest component */}
          <div>מקצועי</div>
        </Modal>
      )}
      {showTheoryTest && (
        <Modal onClose={() => setShowTheoryTest(false)}>
          {/* Replace with your TheoryTest component */}
          <div>עיוני</div>
        </Modal>
      )}
    </div>
  );
}

// Card component for displaying feature cards
function Card({ title, icon }: { title: string; icon?: React.ReactNode }) {
  return (
    <div className="card" role="region" aria-label={title}>
      <h3 className="card-title">{title}</h3>
      {icon && <div className="card-icon">{icon}</div>}
    </div>
  );
}

// SportCard component for the third card
function SportCard({ onClick }: { onClick: () => void }) {
  return (
    <div
      className="card"
      role="button"
      aria-label="מבחן ספורט"
      tabIndex={0}
      onClick={onClick}
    >
      <h3 className="card-title">ספורט</h3>
      <div className="card-icon">
        <FaRunning className="fa-running" />
      </div>
    </div>
  );
}

// Modal component for displaying modals
function Modal({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  return (
    <div style={{
      position: "fixed",
      top: 0, left: 0, right: 0, bottom: 0,
      background: "#0008",
      zIndex: 999,
      display: "flex",
      alignItems: "center",
      justifyContent: "center"
    }}>
      <div style={{ position: "relative" }}>
        <button
          onClick={onClose}
          style={{
            position: "absolute",
            top: 8,
            left: 8,
            background: "transparent",
            border: "none",
            fontSize: 24,
            color: "#333",
            cursor: "pointer"
          }}
          aria-label="סגור"
        >✖</button>
        {children}
      </div>
    </div>
  );
}