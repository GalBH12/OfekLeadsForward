/**
 * OnboardingTour Component
 * -----------------------------------------------------
 * Provides an interactive onboarding tour using react-joyride.
 * Displays step-by-step guidance for new users, commanders, and admins.
 * Supports custom step lists for different contexts (default, profile, unit, admin).
 * Handles tour completion and skip events via callback.
 * Customizes tooltip and button styles for consistent UI.
 */

import React from "react";
import Joyride, { type CallBackProps, STATUS, type Step } from "react-joyride";
import type { Placement } from "react-joyride";

interface OnboardingTourProps {
  run: boolean;          // true = start the tour
  onFinish: () => void;  // called when finished/skipped
  steps?: Step[];        // optional – if not provided, use defaultSteps
}

// All steps according to the IDs in StartPage and Sidebar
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
    target: "#ofek-btn-profile",
    content: "כאן תוכל לגשת לפרופיל האישי שלך.",
    placement: "top" as Placement
  },
  {
    target: "#ofek-btn-home",
    content: "זהו כפתור הבית – חזרה לדף הראשי.",
    placement: "top" as Placement
  },
  {
    target: "#ofek-btn-unit-feed",
    content: "כאן תוכל להיכנס לפיד היחידה – לראות ולשתף פוסטים עם המפקדים שלך כדי לקבל פידבק על העבודה שלך.",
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

// Steps for the profile guide
const profileSteps: Step[] = [
  {
    target: "#user-profile-root",
    content: 'זהו כרטיס הפרופיל האישי שלך באופ"ק.',
    placement: "top" as Placement,
  },
  {
    target: "#user-profile-name",
    content: "כאן מופיע השם המלא שלך כפי שמופיע במערכת.",
  },
  {
    target: "#user-profile-avatar",
    content: "לחיצה כאן תאפשר לך להעלות או לשנות תמונת פרופיל.",
  },
  {
    target: "#user-profile-basic-info",
    content: "כאן תראה את כל הפרטים הבסיסיים: מסגרת, מגדר, דרגה ועוד.",
  },
  {
    target: "#user-profile-docs",
    content: 'כאן יופיעו מסמכים אישיים ("חו\"דים, ראיונות) אם הועלו עבורך.',
  },
  {
    target: "#user-profile-logout",
    content: "וכאן אפשר להתנתק מהמערכת בצורה בטוחה.",
  },
];

// Steps for the unit profiles / soldiers data guide
const unitProfilesSteps: Step[] = [
  {
    target: "#ofek-header-bar",
    content: "ברוך הבא! כאן תוכל לנהל את חיילי היחידה שלך.",
    placement: "bottom",
  },
  {
    target: "#unit-profiles-root",
    content: "כאן מפקדים ומנהלים יכולים לראות את חיילי המסגרת ולערוך חלק מנתוניהם.",
  },
  {
    target: ".unitProfilesTabsRow",
    content: "כאן ניתן לעבור בין חיילי היחידה לבין נתוני החיילים.",
  },
  {
    target: ".unitProfilesSearchInput",
    content: "כאן אפשר לחפש חייל לפי שם או מסגרת (למפקדים/מנהלים).",
  },
  {
    target: ".unitProfilesSoldiersGrid",
    content: "כאן תראה את כרטיסי החיילים. לחיצה על חייל תפתח פרופיל מורחב.",
  },
];

// Steps for the admin / commanders guide
const adminSteps: Step[] = [
  {
    target: "#ofek-header-bar",
    content: "ברוך הבא! כמנהל/מפקד תוכל לערוך הודעות חשובות לכל היחידה/למסגרת שלך.",
    placement: "bottom",
  },
  {
    target: "#ofek-articles-section",
    content: "כאן תוכל לערוך כתבות קיימות או להוסיף כתבה חדשה לכל החיילים ביחידה/במסגרת שלך.",
    placement: "bottom",
  },
  {
    target: "#ofek-important-section",
    content: "כאן תוכל לערוך את ההודעות החשובות שתוצגנה לכל החיילים ביחידה/במסגרת שלך.",
    placement: "top",
  },
  {
    target: "#ofek-btn-unit-profiles",
    content: "כאן תוכל לצפות ולנהל את חיילי היחידה/המסגרת שלך.",
    placement: "top",
  },
  {
    target: "#ofek-btn-profile",
    content: "פרופיל אישי – כאן תוכל לצפות ולערוך את תמונת הפרופיל שלך.",
    placement: "top",
  },
  {
    target: "#ofek-btn-home",
    content: "דף הבית – חזרה למסך הראשי.",
    placement: "top",
  },
  {
    target: "#ofek-btn-tour-footer",
    content: "תוכל להפעיל את המדריך בכל עת מכאן.",
    placement: "top",
  },
];

const OnboardingTour: React.FC<OnboardingTourProps> = ({ run, onFinish, steps }) => {
  // Determines which steps to use for the tour
  const effectiveSteps = steps && steps.length ? steps : defaultSteps;

  // Handles tour completion and skip events
  const handleCallback = (data: CallBackProps) => {
    const { status } = data;
    if (status === STATUS.FINISHED || status === STATUS.SKIPPED) {
      onFinish();
    }
  };

  /**
   * Renders the Joyride tour component with custom styles and localization.
   */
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
          width: "250px",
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
export { adminSteps, profileSteps, unitProfilesSteps };