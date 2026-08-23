/**
 * Checklist Routes
 * ----------------
 * This file provides API endpoints for retrieving a user's checklist status,
 * which tracks progress across various onboarding and learning tasks.
 */

import express from "express";
import authMiddleware from "../Middleware/auth.js";
import checklistData from "../data/checklistData.js";

import { db } from "../config/db.js";
import { userConverter } from "../models/usershema.js";
import { sportTestConverter } from "../models/SportTest.js";
import { mikrahotTestConverter } from "../models/MikrahotTest.js";
import { professionalTestConverter } from "../models/ProfessionalTest.js";

const router = express.Router();


// =======================================================
// Firestore Collections
// =======================================================

const usersCollection = db
  .collection("users")
  .withConverter(userConverter);

const sportTestsCollection = db
  .collection("sportTests")
  .withConverter(sportTestConverter);

const mikrahotTestsCollection = db
  .collection("mikrahotTests")
  .withConverter(mikrahotTestConverter);

const professionalTestsCollection = db
  .collection("professionalTests")
  .withConverter(professionalTestConverter);

const documentsCollection = db.collection("documents");


// =======================================================
// Helpers
// =======================================================

function convertToDate(value) {
  if (!value) return null;

  try {
    // Firestore Timestamp
    if (typeof value.toDate === "function") {
      return value.toDate();
    }

    // Timestamp-like object
    if (
      typeof value === "object" &&
      typeof value.seconds === "number"
    ) {
      return new Date(value.seconds * 1000);
    }

    if (
      typeof value === "object" &&
      typeof value._seconds === "number"
    ) {
      return new Date(value._seconds * 1000);
    }

    const date = new Date(value);

    if (isNaN(date.getTime())) {
      return null;
    }

    return date;
  } catch (error) {
    console.error("convertToDate error:", error);
    return null;
  }
}


function formatDate(value) {
  const date = convertToDate(value);

  if (!date) return "";

  return date.toLocaleDateString("he-IL");
}


function getDateTime(value) {
  const date = convertToDate(value);

  return date ? date.getTime() : 0;
}


function getTaskTitleByKey(key, fallback) {
  const found = checklistData.tasks?.find(
    (task) => task.key === key
  );

  return found?.title || fallback;
}


/**
 * Finds newest document locally.
 *
 * We don't use orderBy() here so Firestore doesn't
 * require a composite index for userId + date.
 */
function getLatestDocument(
  snapshot,
  dateFields = ["createdAt"]
) {
  if (!snapshot || snapshot.empty) {
    return null;
  }

  const documents = snapshot.docs.map((doc) => ({
    ...doc.data(),
    _documentId: doc.id
  }));

  documents.sort((a, b) => {
    const getDocumentDate = (document) => {
      for (const field of dateFields) {
        if (document[field]) {
          return getDateTime(document[field]);
        }
      }

      return 0;
    };

    return getDocumentDate(b) - getDocumentDate(a);
  });

  return documents[0] || null;
}


// =======================================================
// GET /api/my-checklist
// =======================================================

router.get(
  "/my-checklist",
  authMiddleware,
  async (req, res) => {
    /*
     * =====================================================
     * IMPORTANT DEBUG MARKER
     * =====================================================
     *
     * If this code is actually reached, browser response
     * will contain:
     *
     * version: "checklist-v2"
     *
     * and response header:
     *
     * X-Checklist-Version: v2
     */

    console.log("");
    console.log("########################################");
    console.log("🔥 CHECKLIST ROUTE V2 HIT 🔥");
    console.log("URL:", req.originalUrl);
    console.log("METHOD:", req.method);
    console.log("USER:", req.user);
    console.log("########################################");
    console.log("");

    res.set("X-Checklist-Version", "v2");

    try {
      // ===================================================
      // User
      // ===================================================

      const userId = req.user?.userId;

      console.log(
        "🔥 CHECKLIST V2 - USER ID:",
        userId
      );

      if (!userId) {
        return res.status(401).json({
          version: "checklist-v2",
          error: "unauthorized",
          message: "User ID not found"
        });
      }

      const userSnapshot = await usersCollection
        .doc(userId)
        .get();

      console.log(
        "🔥 CHECKLIST V2 - USER EXISTS:",
        userSnapshot.exists
      );

      if (!userSnapshot.exists) {
        return res.status(404).json({
          version: "checklist-v2",
          error: "user_not_found",
          message: "User not found"
        });
      }

      const user = userSnapshot.data();

      const tasks = [];

      console.log(
        "🔥 CHECKLIST V2 - USER DATA LOADED"
      );


      // ===================================================
      // 1. Motivation
      // ===================================================

      const motivationTitle =
        getTaskTitleByKey(
          "motivation",
          "מילוי טופס מוטיבציה"
        );

      const motivationDate =
        user.motivationCreatedAt ||
        user.motivationCompletedDate ||
        null;

      tasks.push({
        key: "motivation",
        title: motivationTitle,

        done: !!user.motivationCompleted,

        details: user.motivationCompleted
          ? motivationDate
            ? `הטופס מולא בתאריך ${formatDate(
                motivationDate
              )}`
            : "הטופס מולא"
          : "טרם מולא טופס מוטיבציה"
      });


      // ===================================================
      // 2. Personal Interview – Direct Commander
      // ===================================================

      const personalInterviewDone =
        !!user.personalInterviewDone;

      const personalInterviewDate =
        user.personalInterviewDate || null;

      tasks.push({
        key: "personalInterview",

        title: "ראיון אישי מפקד ישיר",

        done: personalInterviewDone,

        details: personalInterviewDone
          ? personalInterviewDate
            ? `בוצע בתאריך ${formatDate(
                personalInterviewDate
              )}`
            : "בוצע"
          : "טרם בוצע ראיון אישי עם המפקד הישיר"
      });


      // ===================================================
      // 3. Base Commander Interview
      // ===================================================

      const baseInterviewDone =
        !!user.baseInterviewDone;

      const baseInterviewDate =
        user.baseInterviewDate || null;

      tasks.push({
        key: "baseInterview",

        title: "ראיון אישי מפקד בסיס",

        done: baseInterviewDone,

        details: baseInterviewDone
          ? baseInterviewDate
            ? `בוצע בתאריך ${formatDate(
                baseInterviewDate
              )}`
            : "בוצע"
          : "טרם בוצע ראיון אישי עם המפקד בסיס"
      });


      // ===================================================
      // Stats
      // ===================================================

      const stats =
        user.stats &&
        typeof user.stats === "object"
          ? user.stats
          : {};

      const bookletsProgress =
        stats.bookletsProgress &&
        typeof stats.bookletsProgress === "object"
          ? stats.bookletsProgress
          : {};

      const professionalProgress =
        bookletsProgress.professional &&
        typeof bookletsProgress.professional ===
          "object"
          ? bookletsProgress.professional
          : {};

      const mikrahotProgress =
        bookletsProgress.mikrahot &&
        typeof bookletsProgress.mikrahot ===
          "object"
          ? bookletsProgress.mikrahot
          : {};


      // ===================================================
      // Professional Episodes
      // ===================================================

      const professionalEpisodes =
        checklistData.professionalEpisodes.map(
          (episode) => {
            const progress =
              professionalProgress[
                String(episode.id)
              ] ||
              professionalProgress[episode.id] ||
              {};

            return {
              episodeId: episode.id,

              name: episode.name,

              watched: !!progress.watched,

              quizAnswered:
                !!progress.quizAnswered,

              quizDate:
                progress.quizDate || null
            };
          }
        );


      // ===================================================
      // Mikrahot Episodes
      // ===================================================

      const mikrahotEpisodes =
        checklistData.mikrahotEpisodes.map(
          (episode) => {
            const progress =
              mikrahotProgress[
                String(episode.id)
              ] ||
              mikrahotProgress[episode.id] ||
              {};

            return {
              episodeId: episode.id,

              name: episode.name,

              watched: !!progress.watched,

              quizAnswered:
                !!progress.quizAnswered,

              quizDate:
                progress.quizDate || null
            };
          }
        );


      // ===================================================
      // 4. Mikrahot Watching
      // ===================================================

      const mikrahotWatchItems =
        mikrahotEpisodes.map((episode) => ({
          episodeId: episode.episodeId,

          title: episode.name,

          done: episode.watched,

          details: episode.watched
            ? "נצפה"
            : "לא נצפה"
        }));

      const mikrahotReadCount =
        mikrahotWatchItems.filter(
          (item) => item.done
        ).length;

      tasks.push({
        key: "mikrahotEpisodes",

        title: "לצפות בחוברת מקראות ישראל",

        type: "group",

        done:
          mikrahotWatchItems.length > 0 &&
          mikrahotReadCount ===
            mikrahotWatchItems.length,

        details:
          `קראת ${mikrahotReadCount} מתוך ` +
          `${mikrahotWatchItems.length} פרקים`,

        items: mikrahotWatchItems
      });


      // ===================================================
      // 5. Mikrahot Quizzes
      // ===================================================

      const mikrahotQuizItems =
        mikrahotEpisodes.map((episode) => {
          const testDefinition =
            checklistData.mikrahotTests?.small?.find(
              (test) =>
                test.episodeId ===
                episode.episodeId
            );

          return {
            episodeId: episode.episodeId,

            title:
              testDefinition?.title ||
              `מבחן פרק - ${episode.name}`,

            done: episode.quizAnswered,

            details: episode.quizAnswered
              ? episode.quizDate
                ? `ענה על שאלות הפרק בתאריך ${formatDate(
                    episode.quizDate
                  )}`
                : "ענה על שאלות הפרק"
              : "טרם ענה על שאלות הפרק"
          };
        });

      const mikrahotQuizDoneCount =
        mikrahotQuizItems.filter(
          (item) => item.done
        ).length;

      tasks.push({
        key: "mikrahotQuizzes",

        title:
          "שאלות פרקים – מקראות ישראל",

        type: "group",

        done:
          mikrahotQuizItems.length > 0 &&
          mikrahotQuizDoneCount ===
            mikrahotQuizItems.length,

        details:
          `בוצעו ${mikrahotQuizDoneCount} מתוך ` +
          `${mikrahotQuizItems.length} מבחני פרקים (מקראות)`,

        items: mikrahotQuizItems
      });


      // ===================================================
      // 6. Professional Watching
      // ===================================================

      const professionalWatchItems =
        professionalEpisodes.map(
          (episode) => ({
            episodeId: episode.episodeId,

            title: episode.name,

            done: episode.watched,

            details: episode.watched
              ? "נצפה"
              : "לא נצפה"
          })
        );

      const professionalReadCount =
        professionalWatchItems.filter(
          (item) => item.done
        ).length;

      tasks.push({
        key: "professionalEpisodes",

        title: "לצפות בחוברת מקצועית",

        type: "group",

        done:
          professionalWatchItems.length > 0 &&
          professionalReadCount ===
            professionalWatchItems.length,

        details:
          `קראת ${professionalReadCount} מתוך ` +
          `${professionalWatchItems.length} פרקים`,

        items: professionalWatchItems
      });


      // ===================================================
      // 7. Professional Quizzes
      // ===================================================

      const professionalQuizItems =
        professionalEpisodes.map(
          (episode) => {
            const testDefinition =
              checklistData.professionalTests?.small?.find(
                (test) =>
                  test.episodeId ===
                  episode.episodeId
              );

            return {
              episodeId: episode.episodeId,

              title:
                testDefinition?.title ||
                `מבחן פרק - ${episode.name}`,

              done: episode.quizAnswered,

              details: episode.quizAnswered
                ? episode.quizDate
                  ? `ענה על שאלות הפרק בתאריך ${formatDate(
                      episode.quizDate
                    )}`
                  : "ענה על שאלות הפרק"
                : "טרם ענה על שאלות הפרק"
            };
          }
        );

      const professionalQuizDoneCount =
        professionalQuizItems.filter(
          (item) => item.done
        ).length;

      tasks.push({
        key: "professionalQuizzes",

        title: "שאלות פרקים – מקצועי",

        type: "group",

        done:
          professionalQuizItems.length > 0 &&
          professionalQuizDoneCount ===
            professionalQuizItems.length,

        details:
          `בוצעו ${professionalQuizDoneCount} מתוך ` +
          `${professionalQuizItems.length} מבחני פרקים (מקצועי)`,

        items: professionalQuizItems
      });


      // ===================================================
      // 8. Sport Test
      // ===================================================

      let lastSportTest = null;

      try {
        const sportSnapshot =
          await sportTestsCollection
            .where(
              "userId",
              "==",
              userId
            )
            .get();

        lastSportTest =
          getLatestDocument(
            sportSnapshot,
            ["date", "createdAt"]
          );
      } catch (error) {
        console.error(
          "🔥 CHECKLIST V2 - SPORT TEST ERROR:",
          error
        );
      }

      let sportPassed = false;

      let sportDetails =
        "עדיין לא נבחן במבחן הספורט";

      if (lastSportTest) {
        const sportDate =
          lastSportTest.date ||
          lastSportTest.createdAt ||
          null;

        const gender =
          lastSportTest.gender;

        const distance =
          Number(lastSportTest.distance);

        const time =
          lastSportTest.time;

        if (
          typeof time === "string" &&
          time.includes(":")
        ) {
          const [minutes, seconds] =
            time
              .split(":")
              .map(Number);

          if (
            Number.isFinite(minutes) &&
            Number.isFinite(seconds)
          ) {
            const totalSeconds =
              minutes * 60 + seconds;

            const passSeconds =
              gender === "זכר"
                ? 16 * 60 + 44
                : 21 * 60;

            sportPassed = typeof lastSportTest.passed === "boolean"
              ? lastSportTest.passed
              : Number.isFinite(distance) && distance >= 2 && totalSeconds <= passSeconds;

            const dateText =
              sportDate
                ? ` בתאריך ${formatDate(
                    sportDate
                  )}`
                : "";

            sportDetails =
              sportPassed
                ? `עבר את מבחן הספורט${dateText} (מרחק: ${distance} ק״מ, זמן: ${time})`
                : `לא עבר את מבחן הספורט${dateText} (מרחק: ${distance} ק״מ, זמן: ${time})`;
          }
        }
      }

      tasks.push({
        key: "sportTest",

        title: getTaskTitleByKey(
          "sportTest",
          "מבחן ספורט"
        ),

        done: sportPassed,

        details: sportDetails
      });


      // ===================================================
      // 9. Mikrahot Big Test
      // ===================================================

      let lastMikrahotTest = null;

      try {
        const snapshot =
          await mikrahotTestsCollection
            .where(
              "userId",
              "==",
              userId
            )
            .get();

        lastMikrahotTest =
          getLatestDocument(
            snapshot,
            ["createdAt", "date"]
          );
      } catch (error) {
        console.error(
          "🔥 CHECKLIST V2 - MIKRAHOT ERROR:",
          error
        );
      }

      let mikrahotBigDone = false;

      let mikrahotBigDetails =
        "עדיין לא בוצע המבחן הגדול במקראות ישראל";

      if (lastMikrahotTest) {
        const percent =
          typeof lastMikrahotTest.percent ===
          "number"
            ? lastMikrahotTest.percent
            : Number(
                lastMikrahotTest.percent
              );

        const validPercent =
          Number.isFinite(percent)
            ? percent
            : null;

        const passed =
          typeof lastMikrahotTest.passed ===
          "boolean"
            ? lastMikrahotTest.passed
            : validPercent !== null &&
              validPercent >= 75;

        mikrahotBigDone = passed;

        const date =
          lastMikrahotTest.createdAt ||
          lastMikrahotTest.date;

        const dateText = date
          ? ` בתאריך ${formatDate(date)}`
          : "";

        mikrahotBigDetails =
          validPercent !== null
            ? `${passed ? "עבר" : "לא עבר"} את מבחן המקראות הגדול${dateText} עם ${validPercent}%`
            : `${passed ? "עבר" : "לא עבר"} את מבחן המקראות הגדול${dateText}`;
      }

      tasks.push({
        key: "bigMikrahotTest",

        title:
          checklistData.mikrahotTests
            ?.big?.title ||
          "מבחן מקראות גדול",

        done: mikrahotBigDone,

        details:
          mikrahotBigDetails
      });


      // ===================================================
      // 10. Professional Big Test
      // ===================================================

      let lastProfessionalTest = null;

      try {
        const snapshot =
          await professionalTestsCollection
            .where(
              "userId",
              "==",
              userId
            )
            .get();

        lastProfessionalTest =
          getLatestDocument(
            snapshot,
            ["createdAt", "date"]
          );
      } catch (error) {
        console.error(
          "🔥 CHECKLIST V2 - PROFESSIONAL ERROR:",
          error
        );
      }

      let professionalBigDone =
        false;

      let professionalBigDetails =
        "עדיין לא בוצע המבחן הגדול במקצועי";

      if (lastProfessionalTest) {
        const percent =
          typeof lastProfessionalTest.percent ===
          "number"
            ? lastProfessionalTest.percent
            : Number(
                lastProfessionalTest.percent
              );

        const validPercent =
          Number.isFinite(percent)
            ? percent
            : null;

        const passed =
          typeof lastProfessionalTest.passed ===
          "boolean"
            ? lastProfessionalTest.passed
            : validPercent !== null &&
              validPercent >= 70;

        professionalBigDone =
          passed;

        const date =
          lastProfessionalTest.createdAt ||
          lastProfessionalTest.date;

        const dateText = date
          ? ` בתאריך ${formatDate(date)}`
          : "";

        professionalBigDetails =
          validPercent !== null
            ? `${passed ? "עבר" : "לא עבר"} את המבחן המקצועי הגדול${dateText} עם ${validPercent}%`
            : `${passed ? "עבר" : "לא עבר"} את המבחן המקצועי הגדול${dateText}`;
      }

      tasks.push({
        key: "bigProfessionalTest",

        title:
          checklistData
            .professionalTests?.big
            ?.title ||
          "מבחן מקצועי גדול",

        done:
          professionalBigDone,

        details:
          professionalBigDetails
      });


      // ===================================================
      // Interview Documents
      // ===================================================

      const legacyInterviews = Array.isArray(user.documents?.interview)
        ? user.documents.interview
        : [];
      let storageInterviews = [];
      try {
        const interviewSnapshot = await documentsCollection
          .where("userId", "==", String(userId))
          .where("type", "==", "interview")
          .get();
        storageInterviews = interviewSnapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
      } catch (error) {
        console.error("Checklist interview documents error:", error);
      }
      const interviews = [...legacyInterviews, ...storageInterviews];

      const hasBaseInterview =
        interviews.some(
          (document) =>
            typeof document?.filename ===
              "string" &&
            document.filename.includes(
              "מפקד בסיס"
            )
        );

      const hasPersonalInterview =
        interviews.some(
          (document) =>
            typeof document?.filename ===
              "string" &&
            document.filename.includes(
              "מפקד ישיר"
            )
        );


      tasks.forEach((task) => {
        if (
          task.key ===
          "baseInterview"
        ) {
          task.done =
            !!user.baseInterviewDone ||
            hasBaseInterview;

          if (
            hasBaseInterview &&
            !user.baseInterviewDone
          ) {
            task.details =
              "הועלה מסמך ראיון מפקד בסיס";
          }
        }

        if (
          task.key ===
          "personalInterview"
        ) {
          task.done =
            !!user.personalInterviewDone ||
            hasPersonalInterview;

          if (
            hasPersonalInterview &&
            !user.personalInterviewDone
          ) {
            task.details =
              "הועלה מסמך ראיון מפקד ישיר";
          }
        }
      });


      // ===================================================
      // FINAL RESPONSE
      // ===================================================

      console.log("");
      console.log(
        "🔥 CHECKLIST V2 RETURNING TASKS:",
        tasks.length
      );

      console.log(
        "🔥 CHECKLIST V2 TASK TITLES:",
        tasks.map((task) => task.title)
      );

      console.log("");


      return res.status(200).json({
        version: "checklist-v2",

        tasks,

        hasBaseInterview,

        hasPersonalInterview,

        interviews
      });

    } catch (error) {
      console.error("");
      console.error(
        "🔥 CHECKLIST V2 FATAL ERROR 🔥"
      );

      console.error(error);

      console.error(
        "MESSAGE:",
        error?.message
      );

      console.error(
        "STACK:",
        error?.stack
      );

      console.error("");

      return res.status(500).json({
        version: "checklist-v2",

        error: "server_error",

        message:
          error?.message ||
          "Failed to load checklist"
      });
    }
  }
);


// =======================================================
// Export
// =======================================================

export default router;
