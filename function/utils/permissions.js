// server/utils/permissions.js
import { verifyToken as verifyJwtToken } from "../config/jwt.js";

// Import the shared Firestore instance and user converter
import { db } from "../config/db.js";
import { userConverter } from "../models/usershema.js";

const usersCollection = db.collection("users").withConverter(userConverter);

export const verifyToken = (token) => {
  try {
    return verifyJwtToken(token);
  } catch {
    return null;
  }
};

// לבדוק אם המשתמש Admin – כ־middleware
export const isAdmin = (req, res, next) => {
  if (req.user && req.user.role === "admin") return next();
  return res.status(403).json({ error: "Unauthorized" });
};

// בדיקת הרשאה למסמכים (owner / admin / commander מאותה יחידה)
export const canManageOrViewDocs = async (requester, targetUserId) => {
  if (!requester) return false;

  const isOwner = String(requester.userId) === String(targetUserId);
  const isAdminUser = requester.role === "admin";
  const isCommander = requester.role === "commander";

  if (isOwner || isAdminUser) return true;

  if (isCommander) {
    // Firestore lookups using the applied converter
    const commanderSnapshot = await usersCollection.doc(requester.userId).get();
    const soldierSnapshot = await usersCollection.doc(targetUserId).get();

    if (commanderSnapshot.exists && soldierSnapshot.exists) {
      const commander = commanderSnapshot.data();
      const soldier = soldierSnapshot.data();

      if (commander.unitId && commander.unitId === soldier.unitId) {
        return true;
      }
    }
  }

  return false;
};
