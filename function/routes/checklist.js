// server/routes/checklist.js
import express from "express";
import authMiddleware from "../Middleware/auth.js";
import User from "../models/usershema.js";
import checklistData from "../data/checklistData.js";

// למבחנים הגדולים
import ProfessionalTest from "../models/ProfessionalTest.js";
import MikrahotTest from "../models/MikrahotTest.js";
import SportTest from "../models/SportTest.js";

const router = express.Router();

// עוזר לעיצוב תאריכים
function formatDate(date) {
  if (!date) return "";
  const d = new Date(date);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleDateString("he-IL");
}

// עוזר למצוא כותרת של משימה מתוך checklistData.tasks לפי key
function getTaskTitleByKey(key, fallback) {
  const found =
    checklistData.tasks &&
    checklistData.tasks.find((t) => t.key === key);
  return found?.title || fallback;
}

// GET /api/my-checklist
router.get("/my-checklist", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.userId;
    const user = await User.findById(userId).lean();
    if (!user) return res.status(404).json({ error: "User not found" });

    const tasks = [];

    // --------------------------------------------------
    // 1. מוטיבציה – תאריך שהטופס נוצר / מולא
    // --------------------------------------------------
    const motivationTitle = getTaskTitleByKey(
      "motivation",
      "מילוי טופס מוטיבציה"
    );
    const motivationDate =
      user.motivationCreatedAt || user.motivationCompletedDate || null;

    tasks.push({
      title: motivationTitle,
      done: !!user.motivationCompleted,
      details: user.motivationCompleted
        ? motivationDate
          ? `הטופס מולא בתאריך ${formatDate(motivationDate)}`
          : "הטופס מולא"
        : "טרם מולא טופס מוטיבציה",
    });

    // --------------------------------------------------
    // 2. ראיון אישי – מפקד אישי
    //   מצפה לשדות:
    //   user.personalInterviewDone (boolean)
    //   user.personalInterviewDate (date)
    // --------------------------------------------------
    const personalInterviewDone = !!user.personalInterviewDone;
    const personalInterviewDate = user.personalInterviewDate || null;

    tasks.push({
      title: "ראיון אישי מפקד ישיר",
      done: personalInterviewDone,
      details: personalInterviewDone
        ? personalInterviewDate
          ? `בוצע בתאריך ${formatDate(personalInterviewDate)}`
          : "בוצע (ללא תאריך שמור)"
        : "טרם בוצע ראיון אישי עם המפקד הישיר",
    });

    // --------------------------------------------------
    // 3. ראיון אישי – מפקד בסיס
    //   מצפה לשדות:
    //   user.baseInterviewDone (boolean)
    //   user.baseInterviewDate (date)
    // --------------------------------------------------
    const baseInterviewDone = !!user.baseInterviewDone;
    const baseInterviewDate = user.baseInterviewDate || null;

    tasks.push({
      title: "ראיון אישי מפקד בסיס",
      done: baseInterviewDone,
      details: baseInterviewDone
        ? baseInterviewDate
          ? `בוצע בתאריך ${formatDate(baseInterviewDate)}`
          : "בוצע (ללא תאריך שמור)"
        : "טרם בוצע ראיון אישי עם המפקד בסיס",
    });

    // --------------------------------------------------
    // סטטיסטיקות כלליות מהמשתמש – חוברות ומבחנים
    // --------------------------------------------------
    const stats = user.stats || {};
    const bookletsProgress = stats.bookletsProgress || {};

    const professionalProgress = bookletsProgress.professional || {};
    const mikrahotProgress = bookletsProgress.mikrahot || {};

    // נבנה מערכים לפרקים – כולל watched + quizAnswered + quizDate
    const professionalEpisodes = checklistData.professionalEpisodes.map(
      (ep) => {
        const progress = professionalProgress[String(ep.id)] || {};
        return {
          episodeId: ep.id,
          name: ep.name,
          watched: !!progress.watched,
          quizAnswered: !!progress.quizAnswered,
          quizDate: progress.quizDate || null,
        };
      }
    );

    const mikrahotEpisodes = checklistData.mikrahotEpisodes.map((ep) => {
      const progress = mikrahotProgress[String(ep.id)] || {};
      return {
        episodeId: ep.id,
        name: ep.name,
        watched: !!progress.watched,
        quizAnswered: !!progress.quizAnswered,
        quizDate: progress.quizDate || null,
      };
    });

    // --------------------------------------------------
    // 4. פרקים של מקראות – צפייה בחוברת מקראות ישראל
    // --------------------------------------------------
    const mikrahotWatchItems = mikrahotEpisodes.map((ep) => ({
      title: ep.name,
      done: ep.watched,
      details: ep.watched ? "נצפה" : "לא נצפה",
    }));
    const mikrahotReadCount = mikrahotWatchItems.filter(
      (i) => i.done
    ).length;

    tasks.push({
      title: "לצפות בחוברת מקראות ישראל",
      type: "group",
      done:
        mikrahotWatchItems.length > 0 &&
        mikrahotReadCount === mikrahotWatchItems.length,
      details: `קראת ${mikrahotReadCount} מתוך ${mikrahotWatchItems.length} פרקים`,
      items: mikrahotWatchItems,
    });

    // --------------------------------------------------
    // 5. שאלות פרקים של מקראות – מבחני פרקים (הקטנים)
    //    לא אכפת מציון – רק שעשה, אבל אם יש תאריך נציג
    //    מצפה ל-progress.quizAnswered ו-progress.quizDate
    // --------------------------------------------------
    const mikrahotQuizItems = mikrahotEpisodes.map((ep) => {
      const done = ep.quizAnswered;
      return {
        title: `מבחן פרק - ${ep.name}`,
        done,
        details: done
          ? ep.quizDate
            ? `ענה על שאלות הפרק בתאריך ${formatDate(ep.quizDate)}`
            : "ענה על שאלות הפרק"
          : "טרם ענה על שאלות הפרק",
      };
    });

    const mikrahotQuizDoneCount = mikrahotQuizItems.filter(
      (i) => i.done
    ).length;

    tasks.push({
      title: "שאלות פרקים – מקראות ישראל",
      type: "group",
      done:
        mikrahotQuizItems.length > 0 &&
        mikrahotQuizDoneCount === mikrahotQuizItems.length,
      details: `בוצעו ${mikrahotQuizDoneCount} מתוך ${mikrahotQuizItems.length} מבחני פרקים (מקראות)`,
      items: mikrahotQuizItems,
    });

    // --------------------------------------------------
    // 6. פרקים של מקצועי – צפייה בחוברת מקצועית
    // --------------------------------------------------
    const professionalWatchItems = professionalEpisodes.map((ep) => ({
      title: ep.name,
      done: ep.watched,
      details: ep.watched ? "נצפה" : "לא נצפה",
    }));
    const professionalReadCount = professionalWatchItems.filter(
      (i) => i.done
    ).length;

    tasks.push({
      title: "לצפות בחוברת מקצועית",
      type: "group",
      done:
        professionalWatchItems.length > 0 &&
        professionalReadCount === professionalWatchItems.length,
      details: `קראת ${professionalReadCount} מתוך ${professionalWatchItems.length} פרקים`,
      items: professionalWatchItems,
    });

    // --------------------------------------------------
    // 7. שאלות פרקים של מקצוע – מבחני פרקים (הקטנים)
    // --------------------------------------------------
    const professionalQuizItems = professionalEpisodes.map((ep) => {
      const done = ep.quizAnswered;
      return {
        title: `מבחן פרק - ${ep.name}`,
        done,
        details: done
          ? ep.quizDate
            ? `ענה על שאלות הפרק בתאריך ${formatDate(ep.quizDate)}`
            : "ענה על שאלות הפרק"
          : "טרם ענה על שאלות הפרק",
      };
    });

    const professionalQuizDoneCount = professionalQuizItems.filter(
      (i) => i.done
    ).length;

    tasks.push({
      title: "שאלות פרקים – מקצועי",
      type: "group",
      done:
        professionalQuizItems.length > 0 &&
        professionalQuizDoneCount === professionalQuizItems.length,
      details: `בוצעו ${professionalQuizDoneCount} מתוך ${professionalQuizItems.length} מבחני פרקים (מקצועי)`,
      items: professionalQuizItems,
    });

    // --------------------------------------------------
    // 8. מבחן ספורט – לפי מבחן אמיתי ממסד הנתונים
    // --------------------------------------------------
    const lastSportTest = await SportTest.findOne({ userId }).sort({ date: -1 }).lean();
    let sportPassed = false;
    let sportDetails = "עדיין לא נבחן במבחן הספורט";
    let sportDate = null;
    let sportScore = null;

    if (lastSportTest) {
      sportDate = lastSportTest.date || lastSportTest.createdAt;
      sportScore = lastSportTest.distance;
      // בדוק אם עבר לפי הלוגיקה של SportTest.tsx
      const gender = lastSportTest.gender;
      const distance = lastSportTest.distance;
      const time = lastSportTest.time;
      const [minutes, seconds] = time.split(":").map(Number);
      const totalSeconds = minutes * 60 + seconds;
      const passSeconds = gender === "זכר" ? 16 * 60 + 44 : 21 * 60 + 0;
      sportPassed = distance >= 2 && totalSeconds <= passSeconds;

      sportDetails = sportPassed
        ? `עבר את מבחן הספורט${sportDate ? " בתאריך " + formatDate(sportDate) : ""} (מרחק: ${distance} ק״מ, זמן: ${time})`
        : `לא עבר את מבחן הספורט${sportDate ? " בתאריך " + formatDate(sportDate) : ""} (מרחק: ${distance} ק״מ, זמן: ${time})`;
    }

    tasks.push({
      title: getTaskTitleByKey("sportTest", "מבחן ספורט"),
      done: sportPassed,
      details: sportDetails,
    });

    // --------------------------------------------------
    // 9. מבחן מקראות – מבחן גדול (מאגר גדול)
    //     done = עבר (לא רק נבחן)
    //     אם יש שדה passed נשתמש בו, אחרת לפי אחוז (>=60 למשל)
    // --------------------------------------------------
    const lastMikrahotTest = await MikrahotTest.findOne({ userId })
      .sort({ createdAt: -1 })
      .lean();

    let mikrahotBigDone = false;
    let mikrahotBigDetails = "עדיין לא בוצע המבחן הגדול במקראות ישראל";

    if (lastMikrahotTest) {
      const percent =
        typeof lastMikrahotTest.percent === "number"
          ? lastMikrahotTest.percent
          : null;
      const hasPassedField =
        typeof lastMikrahotTest.passed === "boolean";
      const passed = hasPassedField
        ? lastMikrahotTest.passed
        : percent !== null && percent >= 60; // אפשר לשנות לסף אחר

      mikrahotBigDone = passed;

      const dateStr = formatDate(lastMikrahotTest.createdAt);
      if (percent !== null) {
        mikrahotBigDetails = `${passed ? "עבר" : "לא עבר"} את מבחן המקראות הגדול בתאריך ${dateStr} עם ${percent}%`;
      } else {
        mikrahotBigDetails = `${passed ? "עבר" : "לא עבר"} את מבחן המקראות הגדול בתאריך ${dateStr}`;
      }
    }

    tasks.push({
      title: "מבחן מקראות (גדול)",
      done: mikrahotBigDone,
      details: mikrahotBigDetails,
    });

    // --------------------------------------------------
    // 10. מבחן מקצועי – מבחן גדול (מאגר גדול)
    // --------------------------------------------------
    const lastProfessionalTest = await ProfessionalTest.findOne({
      userId,
    })
      .sort({ createdAt: -1 })
      .lean();

    let professionalBigDone = false;
    let professionalBigDetails =
      "עדיין לא בוצע המבחן הגדול במקצועי";

    if (lastProfessionalTest) {
      const percent =
        typeof lastProfessionalTest.percent === "number"
          ? lastProfessionalTest.percent
          : null;
      const hasPassedField =
        typeof lastProfessionalTest.passed === "boolean";
      const passed = hasPassedField
        ? lastProfessionalTest.passed
        : percent !== null && percent >= 60; // אפשר לשנות סף

      professionalBigDone = passed;

      const dateStr = formatDate(lastProfessionalTest.createdAt);
      if (percent !== null) {
        professionalBigDetails = `${
          passed ? "עבר" : "לא עבר"
        } את המבחן המקצועי הגדול בתאריך ${dateStr} עם ${percent}%`;
      } else {
        professionalBigDetails = `${
          passed ? "עבר" : "לא עבר"
        } את המבחן המקצועי הגדול בתאריך ${dateStr}`;
      }
    }

    tasks.push({
      title: "מבחן מקצועי (גדול)",
      done: professionalBigDone,
      details: professionalBigDetails,
    });

    // --------------------------------------------------
    // עדכון סטטוס משימות לפי מסמכים
    // --------------------------------------------------
    // נניח שיש לך user.documents.interview שהוא מערך של מסמכים
    const interviews = Array.isArray(user.documents?.interview) ? user.documents.interview : [];

    // בדוק אם יש ראיון מפקד בסיס
    const hasBaseInterview = interviews.some(doc =>
      doc.filename && doc.filename.includes("מפקד בסיס")
    );

    // בדוק אם יש ראיון אישי
    const hasPersonalInterview = interviews.some(doc =>
      doc.filename && doc.filename.includes("מפקד ישיר")
    );

    tasks.forEach(task => {
      if (task.title.includes("מפקד בסיס")) {
        // יסמן כבוצע אם יש מסמך ראיון מתאים
        task.done = !!user.baseInterviewDone || hasBaseInterview;
        if (hasBaseInterview && !user.baseInterviewDone) {
          task.details = "הועלה מסמך ראיון מפקד בסיס";
        }
      }
      if (task.title.includes("מפקד ישיר")) {
        // יסמן כבוצע אם יש מסמך ראיון מתאים
        task.done = !!user.personalInterviewDone || hasPersonalInterview;
        if (hasPersonalInterview && !user.personalInterviewDone) {
          task.details = "הועלה מסמך ראיון מפקד ישיר";
        }
      }
    });

    // אפשר להחזיר את זה ל-frontend או להשתמש בזה לסטטוס
    return res.json({
      tasks,
      hasBaseInterview,
      hasPersonalInterview,
      interviews, // כל המסמכים
    });
  } catch (err) {
    console.error("my-checklist route error:", err);
    return res.status(500).json({ error: "server_error" });
  }
});

export default router;