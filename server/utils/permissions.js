// server/utils/permissions.js
import jwt from "jsonwebtoken";
import { JWT_SECRET } from "../config/jwt.js";
import User from "../models/usershema.js";

export const verifyToken = (token) => {
  try {
    return jwt.verify(token, JWT_SECRET);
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
    const commander = await User.findById(requester.userId).lean();
    const soldier = await User.findById(targetUserId).lean();
    if (commander && soldier && commander.unitId && commander.unitId === soldier.unitId) {
      return true;
    }
  }

  return false;
};
