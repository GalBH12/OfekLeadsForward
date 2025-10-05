import { useState, useEffect } from "react";
import "../styles/AlternatingArticles.css";

interface ArticleData {
  title: string;
  text: string;
  image: string;
  link: string;
}

const articles: ArticleData[] = [
  {
    title: "לאור ההתפתחויות - הרמטכל כינס הערכת מצב מיוחדת.",
    text: "",
    image: "https://i.imgur.com/2xZ6s5X.png",
    link: "https://www.idf.il/אתרי-יחידות/יומן-המלחמה/יומן-המלחמה-כל-העדכונים-והתיעודים/"
  },
  {
    title: "אותר תוואי תתק ובתוכו מחרטה לייצור אמלח. תיעוד מבפנים",
    text: "",
    image: "https://i.imgur.com/qAkIi4r.png",
    link: "https://www.idf.il/אתרי-יחידות/יומן-המלחמה/כל-הכתבות/הפצות/אותר-תוואי-תת-ק-ובתוכו-מחרטה-לייצור-אמל-ח-בעיר-עזה/"
  },
  {
    title: "3 מבצעים חטיבתיים, כ-35 אמצעי לחימה מוחרמים ו-60 עצורים",
    text: "",
    image: "https://i.imgur.com/NWxHz9O.png",
    link: "https://www.idf.il/אתרי-יחידות/פיקוד-המרכז/כל-הכתבות/2025/סיכום-פעילות-כוחות-צה-ל-במהלך-השבוע-בפיקוד-המרכז/"
  }
];

export default function AlternatingArticles() {
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrent(c => (c + 1) % articles.length);
    }, 4000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="card">
      <div className={`article-row ${current % 2 === 0 ? "normal" : "reverse"}`}>
        <a
          href={articles[current].link}
          target="_blank"
          rel="noopener noreferrer"
          className="article-link"
        >
          <img src={articles[current].image} alt={articles[current].title} className="article-img" />
          <div className="article-content">
            <h3>{articles[current].title}</h3>
            <p>{articles[current].text}</p>
          </div>
        </a>
      </div>
      <div className="article-dots">
        {articles.map((_, idx) => (
          <span
            key={idx}
            onClick={() => setCurrent(idx)}
            className={`article-dot${idx === current ? " active" : ""}`}
          />
        ))}
      </div>
    </div>
  );
}