// Middleware/auth.js
import { verifyToken } from "../config/jwt.js";

function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ")
    ? authHeader.substring(7)
    : null;

  if (!token) {
    return res.status(401).json({ error: "No token provided" });
  }

  const decoded = verifyToken(token);
  if (!decoded) {
    return res.status(401).json({ error: "Invalid token" });
  }

  // 🔹 חשוב: נורמליזציה של ה־ID
  const userId = decoded.userId || decoded._id || decoded.id;

  req.user = {
    ...decoded,
    _id: userId, // מעכשיו בכל הקוד יהיה req.user._id
    id: userId,  // ואם יש קוד שמשתמש ב-id
  };

  next();
}

export default authMiddleware;
export const authenticateToken = authMiddleware;