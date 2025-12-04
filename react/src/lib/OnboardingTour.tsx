// src/lib/OnboardingTour.tsx
import React from "react";
import Joyride, { type CallBackProps, STATUS, type Step } from "react-joyride";
import type { Placement } from "react-joyride";

interface OnboardingTourProps {
  run: boolean;          // true = להתחיל מדריך
  onFinish: () => void;  // נקרא כשמסיימים/מדלגים
  steps?: Step[];        // אופציונלי – אם לא מועבר, נשתמש ב-defaultSteps
}

// 👣 כל ה־steps לפי ה־id-ים שיש לך ב־StartPage וה־Sidebar
const defaultSteps: Step[] = [
  {
    target: "#ofek-header-bar",
    content: "ברוך הבא לאופ\"ק! זהו סרגל הניווט העליון.",
    placement: "bottom" as Placement
  },
  {
    target: "#ofek-btn-checklist",
    content: "כאן תוכל לעקוב אחרי המשימות האישיות שלך.",
    placement: "bottom" as Placement
  },
  {
    target: "#ofek-btn-book",
    content: "כאן תוכל לפתוח את חוברת המקראות.",
    placement: "bottom" as Placement
  },
  {
    target: "#ofek-btn-professional-book",
    content: "וכאן חוברת החומר המקצועי.",
    placement: "bottom" as Placement
  },
  {
    target: "#ofek-btn-notifications",
    content: "כאן תוכל לראות התראות חדשות מהמערכת או מהמפקדים.",
    placement: "auto" as Placement
  },
  {
  target: "#ofek-articles-section",
  content: "כאן תוכל לראות כתבות חדשות שמפקדים מעלים. לחץ על כתבה כדי לקרוא אותה במלואה.",
  placement: "top" as Placement
},
  {
    target: "#ofek-tests-section",
    content: "זה אזור המבחנים – ספורט, מקצועי ומקראות.",
    placement: "top" as Placement
  },
  {
    target: "#ofek-important-section",
    content: "כאן תופיע תמיד ההודעה החשובה האחרונה מהמפקדים.",
    placement: "top" as Placement
  },
  {
    target: "#ofek-btn-home",
    content: "זהו כפתור הבית – חזרה לדף הראשי.",
    placement: "top" as Placement
  },
  {
    target: "#ofek-btn-profile",
    content: "כאן תוכל לגשת לפרופיל האישי שלך.",
    placement: "top" as Placement
  },
  {
    target: "#ofek-btn-unit-profiles",
    content: "לחיילים ומפקדים – כאן תראו את חיילי היחידה.",
    placement: "top" as Placement
  },
  {
    target: "#ofek-btn-tour-footer",
    content: "ואם תרצה – תמיד אפשר לפתוח מחדש את המדריך מכאן.",
    placement: "top" as Placement
  },
];

const OnboardingTour: React.FC<OnboardingTourProps> = ({ run, onFinish, steps }) => {
  const effectiveSteps = steps && steps.length ? steps : defaultSteps;

  const handleCallback = (data: CallBackProps) => {
    const { status } = data;
    if (status === STATUS.FINISHED || status === STATUS.SKIPPED) {
      onFinish();
    }
  };

  return (
    <Joyride
      steps={effectiveSteps}
      run={run}
      continuous
      showSkipButton
      showProgress={false}
      scrollToFirstStep
      callback={handleCallback}
      locale={{
        back: "אחורה",
        close: "סיום",
        last: "סיום",
        next: "הבא",
        skip: "דלג"
      }}
      styles={{
        options: {
          zIndex: 3000,
          primaryColor: "#2980b9",
          textColor: "#222",
          backgroundColor: "#fff",
          overlayColor: "rgba(44, 62, 80, 0.3)",
          width: "250px", // קטן יותר
        },
        buttonClose: {
          color: "#fff",
          backgroundColor: "#e74c3c",
          borderRadius: 8,
          fontWeight: "bold",
          fontSize: 16,
          padding: "8px 16px"
        },
        buttonNext: {
          color: "#fff",
          backgroundColor: "#2980b9",
          borderRadius: 8,
          fontWeight: "bold",
          fontSize: 16,
          padding: "8px 16px"
        },
        buttonBack: {
          color: "#2980b9",
          backgroundColor: "#fff",
          borderRadius: 8,
          fontWeight: "bold",
          fontSize: 16,
          border: "1px solid #2980b9",
          padding: "8px 16px"
        },
        buttonSkip: {
          color: "#fff",
          backgroundColor: "#7f8c8d",
          borderRadius: 8,
          fontWeight: "bold",
          fontSize: 16,
          padding: "8px 16px"
        },
        tooltip: {
          borderRadius: 16,
          boxShadow: "0 4px 24px rgba(44,62,80,0.15)",
          padding: "18px 12px",
        },
        tooltipContent: {
          fontSize: 18,
          color: "#222",
        },
        tooltipTitle: {
          fontWeight: "bold",
          fontSize: 20,
          color: "#2980b9",
        },
        spotlight: {
          borderRadius: 12,
          boxShadow: "0 0 0 4px #2980b9"
        }
      }}
    />
  );
};

export default OnboardingTour;