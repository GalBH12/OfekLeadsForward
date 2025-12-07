/**
 * Checklist Routes
 * ----------------
 * This file provides API endpoints for retrieving a user's checklist status,
 * which tracks progress across various onboarding and learning tasks.
 * The checklist includes motivation form completion, personal and base interviews,
 * booklet episode progress, quiz completions, sport test results, and major test achievements.
 * 
 * Dependencies:
 * - express: For routing and handling HTTP requests.
 * - authMiddleware: Middleware for authenticating requests using JWT.
 * - User: Mongoose user model for accessing and updating user data.
 * - checklistData: Static data describing available checklist tasks and episodes.
 * - ProfessionalTest, MikrahotTest, SportTest: Mongoose models for test results.
 */

import express from "express";
import authMiddleware from "../Middleware/auth.js";
import User from "../models/usershema.js";
import checklistData from "../data/checklistData.js";

// Models for major tests
import ProfessionalTest from "../models/ProfessionalTest.js";
import MikrahotTest from "../models/MikrahotTest.js";
import SportTest from "../models/SportTest.js";

const router = express.Router();

/**
 * formatDate
 * ----------
 * Formats a date object or string to a readable Hebrew date string.
 * Returns an empty string if the date is invalid or missing.
 */
function formatDate(date) {
  if (!date) return "";
  const d = new Date(date);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleDateString("he-IL");
}

/**
 * getTaskTitleByKey
 * -----------------
 * Retrieves a task title from checklistData by its key.
 * If not found, returns the provided fallback string.
 */
function getTaskTitleByKey(key, fallback) {
  const found =
    checklistData.tasks &&
    checklistData.tasks.find((t) => t.key === key);
  return found?.title || fallback;
}

/**
 * GET /api/my-checklist
 * ---------------------
 * Returns the checklist status for the authenticated user.
 * 
 * Steps:
 * 1. Fetches the user document by userId from JWT.
 * 2. Builds a list of checklist tasks, including:
 *    - Motivation form status and date.
 *    - Personal interview status and date.
 *    - Base interview status and date.
 *    - Progress in booklet episodes (professional and mikrahot), including watched status and quiz completion.
 *    - Grouped tasks for watching episodes and answering quizzes.
 *    - Sport test status, including pass/fail logic and details.
 *    - Major tests (professional and mikrahot), including pass/fail and percentage.
 *    - Updates interview tasks if relevant documents are uploaded.
 * 3. Returns a JSON object with all tasks, interview document status, and uploaded interview documents.
 * 
 * Response:
 * - tasks: Array of checklist items/groups with completion status and details.
 * - hasBaseInterview: Boolean indicating if a base interview document exists.
 * - hasPersonalInterview: Boolean indicating if a personal interview document exists.
 * - interviews: Array of uploaded interview documents.
 * 
 * Error Handling:
 * - Returns 404 if user not found.
 * - Returns 500 on server errors.
 */
router.get("/my-checklist", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.userId;
    const user = await User.findById(userId).lean();
    if (!user) return res.status(404).json({ error: "User not found" });

    const tasks = [];

    // --------------------------------------------------
    // 1. Motivation Form – Date the form was created or completed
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
    // 2. Personal Interview – Direct Commander
    //    Expects fields:
    //    user.personalInterviewDone (boolean)
    //    user.personalInterviewDate (date)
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
    // 3. Personal Interview – Base Commander
    //    Expects fields:
    //    user.baseInterviewDone (boolean)
    //    user.baseInterviewDate (date)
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
    // General statistics from user – Booklets and Tests
    // --------------------------------------------------
    const stats = user.stats || {};
    const bookletsProgress = stats.bookletsProgress || {};

    const professionalProgress = bookletsProgress.professional || {};
    const mikrahotProgress = bookletsProgress.mikrahot || {};

    // Build arrays for episodes – includes watched + quizAnswered + quizDate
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
    // 4. Mikrahot Episodes – Watching Booklet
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
    // 5. Mikrahot Episode Quizzes – Small Chapter Tests
    //    Only cares if answered, but shows date if available
    //    Expects progress.quizAnswered and progress.quizDate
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
    // 6. Professional Episodes – Watching Booklet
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
    // 7. Professional Episode Quizzes – Small Chapter Tests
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
    // 8. Sport Test – Based on actual test from database
    // --------------------------------------------------
    const lastSportTest = await SportTest.findOne({ userId }).sort({ date: -1 }).lean();
    let sportPassed = false;
    let sportDetails = "עדיין לא נבחן במבחן הספורט";
    let sportDate = null;
    let sportScore = null;

    if (lastSportTest) {
      sportDate = lastSportTest.date || lastSportTest.createdAt;
      sportScore = lastSportTest.distance;
      // Check if passed according to SportTest.tsx logic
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
    // 9. Mikrahot Major Test – Big Test (Question Bank)
    //     done = passed (not just tested)
    //     If there's a 'passed' field, use it, otherwise use percent (>=60 for pass)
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
        : percent !== null && percent >= 60;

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
    // 10. Professional Major Test – Big Test (Question Bank)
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
        : percent !== null && percent >= 60;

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
    // Update interview task status based on uploaded documents
    // --------------------------------------------------
    // Assumes user.documents.interview is an array of documents
    const interviews = Array.isArray(user.documents?.interview) ? user.documents.interview : [];

    // Check if there's a base commander interview document
    const hasBaseInterview = interviews.some(doc =>
      doc.filename && doc.filename.includes("מפקד בסיס")
    );

    // Check if there's a direct commander interview document
    const hasPersonalInterview = interviews.some(doc =>
      doc.filename && doc.filename.includes("מפקד ישיר")
    );

    tasks.forEach(task => {
      if (task.title.includes("מפקד בסיס")) {
        // Mark as done if a matching interview document exists
        task.done = !!user.baseInterviewDone || hasBaseInterview;
        if (hasBaseInterview && !user.baseInterviewDone) {
          task.details = "הועלה מסמך ראיון מפקד בסיס";
        }
      }
      if (task.title.includes("מפקד ישיר")) {
        // Mark as done if a matching interview document exists
        task.done = !!user.personalInterviewDone || hasPersonalInterview;
        if (hasPersonalInterview && !user.personalInterviewDone) {
          task.details = "הועלה מסמך ראיון מפקד ישיר";
        }
      }
    });

    // Return checklist status to frontend
    return res.json({
      tasks,
      hasBaseInterview,
      hasPersonalInterview,
      interviews, // All uploaded interview documents
    });
  } catch (err) {
    console.error("my-checklist route error:", err);
    return res.status(500).json({ error: "server_error" });
  }
});

export default router;