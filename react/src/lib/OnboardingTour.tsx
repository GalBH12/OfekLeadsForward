// src/lib/OnboardingTour.tsx
import React from "react";
import Joyride, { type CallBackProps, STATUS, type Step } from "react-joyride";

interface OnboardingTourProps {
  run: boolean;          // true = להתחיל מדריך
  onFinish: () => void;  // נקרא כשמסיימים/מדלגים
}

// 👣 כל ה־steps לפי ה־id-ים שיש לך ב־StartPage וה־Sidebar
const steps: Step[] = [
  {
    target: "#ofek-header-bar",
    content: "ברוך הבא לאופ\"ק! זהו סרגל הניווט העליון.",
    placement: "bottom"
  },
  {
    target: "#ofek-btn-checklist",
    content: "כאן תראה את מעקב המשימות האישי שלך.",
    placement: "bottom"
  },
  {
    target: "#ofek-btn-book",
    content: "כאן תוכל לפתוח את חוברת המקראות.",
    placement: "bottom"
  },
  {
    target: "#ofek-btn-professional-book",
    content: "וכאן חוברת החומר המקצועי.",
    placement: "bottom"
  },
  {
    target: "#ofek-tests-section",
    content: "זה אזור המבחנים – ספורט, מקצועי ומקראות.",
    placement: "top"
  },
  {
    target: "#ofek-important-section",
    content: "כאן תופיע תמיד ההודעה החשובה האחרונה מהמפקדים.",
    placement: "top"
  },
  {
    target: "#ofek-btn-tour-footer",
    content: "ואם תרצה – תמיד אפשר לפתוח מחדש את המדריך מכאן.",
    placement: "top"
  }
];

const OnboardingTour: React.FC<OnboardingTourProps> = ({ run, onFinish }) => {
  const handleCallback = (data: CallBackProps) => {
    const { status } = data;

    // סיימו או דילגו – מכבים את המדריך
    if (status === STATUS.FINISHED || status === STATUS.SKIPPED) {
      onFinish();
    }
  };

  return (
    <Joyride
      steps={steps}
      run={run}
      continuous
      showSkipButton
      showProgress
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
          zIndex: 2000
        }
      }}
    />
  );
};

export default OnboardingTour;
