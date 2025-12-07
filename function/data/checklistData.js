// server/data/checklistData.js

export default {
  // =======================================================
  // General Tasks
  // =======================================================
  // List of general tasks for soldiers (motivation form, sports test, etc.)
  tasks: [
    { key: "motivation", title: "מילוי טופס מוטיבציה" },
    { key: "sportTest", title: "מבחן ספורט" },
    // Major tests
    { key: "bigProfessionalTest", title: "מבחן מקצועי גדול" },
    { key: "bigMikrahotTest", title: "מבחן מקראות גדול" }
  ],

  // =======================================================
  // Professional Episodes
  // =======================================================
  // Chapters for professional material (used for tests and study)
  professionalEpisodes: [
    { id: 1, name: "פרק 1 - יסודות מקצועיים" },
    { id: 2, name: "פרק 2 - תחקיר" },
    { id: 3, name: "פרק 3 - עזרה ראשונה" },
    { id: 4, name: "פרק 4 - קשר" },
    { id: 5, name: "פרק 5 - נשק" },
    { id: 6, name: "פרק 6 - טופוגרפיה" }
  ],

  // =======================================================
  // Mikrahot Israel Episodes
  // =======================================================
  // Chapters for Mikrahot Israel material (used for tests and study)
  mikrahotEpisodes: [
    { id: 1, name: "פרק 1 - ישראל תעודת זהות" },
    { id: 2, name: "פרק 2 - הפסיפס הישראלי" },
    { id: 3, name: "פרק 3 - תולדות עם ישראל" },
    { id: 4, name: "פרק 4 - ימי השואה" },
    { id: 5, name: "פרק 5 - בדרך לעצמאות" },
    { id: 6, name: "פרק 6 - הכרזת העצמאות" },
    { id: 7, name: "פרק 7 - ביטחון ישראל" }
  ],

  // =======================================================
  // Professional Tests (Big + By Episodes)
  // =======================================================
  // Definitions for professional tests: one big test and smaller tests per episode
  professionalTests: {
    big: { id: "big", title: "מבחן מקצועי גדול" },
    small: [
      { id: "p1", episodeId: 1, title: "מבחן פרק 1 - יסודות מקצועיים" },
      { id: "p2", episodeId: 2, title: "מבחן פרק 2 - תחקיר" },
      { id: "p3", episodeId: 3, title: "מבחן פרק 3 - עזרה ראשונה" },
      { id: "p4", episodeId: 4, title: "מבחן פרק 4 - קשר" },
      { id: "p5", episodeId: 5, title: "מבחן פרק 5 - נשק" },
      { id: "p6", episodeId: 6, title: "מבחן פרק 6 - טופוגרפיה" }
    ]
  },

  // =======================================================
  // Mikrahot Tests (Big + By Episodes)
  // =======================================================
  // Definitions for Mikrahot tests: one big test and smaller tests per episode
  mikrahotTests: {
    big: { id: "big", title: "מבחן מקראות גדול" },
    small: [
      { id: "m1", episodeId: 1, title: "מבחן פרק 1 - ישראל תעודת זהות" },
      { id: "m2", episodeId: 2, title: "מבחן פרק 2 - הפסיפס הישראלי" },
      { id: "m3", episodeId: 3, title: "מבחן פרק 3 - תולדות עם ישראל" },
      { id: "m4", episodeId: 4, title: "מבחן פרק 4 - ימי השואה" },
      { id: "m5", episodeId: 5, title: "מבחן פרק 5 - בדרך לעצמאות" },
      { id: "m6", episodeId: 6, title: "מבחן פרק 6 - הכרזת העצמאות" },
      { id: "m7", episodeId: 7, title: "מבחן פרק 7 - ביטחון ישראל" }
    ]
  }
};
