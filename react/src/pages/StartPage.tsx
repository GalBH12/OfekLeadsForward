import Sidebar from "./sidebar";
import "../styles/base.css";

// Props for the StartPage component
interface StartPageProps {
  displayName: string; // User's display name
  onLogout: () => void; // Callback for logout action
  onShowProfile: (nickname: string) => void; // Callback to show user profile
}

// Main StartPage component
export default function App({ onLogout }: StartPageProps) {
  return (
    <div>
      {/* Sidebar navigation */}
      <Sidebar onLogout={onLogout} />
      <main className="container">
        {/* Features section */}
        <section className="grid" aria-labelledby="features-title">
          <h2 className="section-title" id="features-title" style={{ gridColumn: "1 / -1" }}>תכונות</h2>
          <article><Card title="אחד" /></article>
          <article><Card title="שניים" /></article>
        </section>
        {/* More features section */}
        <section className="grid2" aria-labelledby="more-features-title">
          <h2 className="section-title" id="more-features-title" style={{ gridColumn: "1 / -1" }}>תכונות נוספות</h2>
          <article><Card title="שלושה" /></article>
          <article><Card title="ארבעה" /></article>
          <article><Card title="חמישה" /></article>
        </section>
        {/* Additional features section */}
        <section className="grid3" aria-labelledby="more-features-title-2">
          <h2 className="section-title" id="more-features-title-2" style={{ gridColumn: "1 / -1" }}>תכונות נוספות</h2>
          <article><Card title="שישה" /></article>
        </section>
      </main>
    </div>
  );
}

// Card component for displaying feature cards
function Card({ title }: { title: string }) {
  return (
    <div className="card" role="region" aria-label={title}>
      <h3>{title}</h3>
      <p>רספונסיבי ונגיש כברירת מחדל.</p>
      <a href="#" role="button">פעולה</a>
    </div>
  );
}