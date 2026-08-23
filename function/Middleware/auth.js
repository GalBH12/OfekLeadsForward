// Middleware/auth.js

// =======================================================
// Imports
// =======================================================
// Import the verifyToken function for JWT validation
import { verifyToken } from "../config/jwt.js";
import { db } from "../config/db.js";
import { readCookie, setSessionCookie } from "../utils/session.js";

// =======================================================
// Authentication Middleware
// =======================================================
// Express middleware to authenticate requests using JWT tokens.
// - Extracts the token from the Authorization header.
// - Verifies the token and decodes user information.
// - Normalizes the user ID for consistent access in req.user.
// - Attaches the user object to the request for downstream handlers.
// - Responds with 401 if the token is missing or invalid.
async function authMiddleware(req, res, next) {
  // 🔹 אילוץ Content-Type כ-JSON כדי למנוע מ-Firebase Hosting להחזיר קובץ HTML בשגיאות 401
  res.setHeader("Content-Type", "application/json");

  const authHeader = req.headers.authorization || "";
  const bearerToken = authHeader.startsWith("Bearer ") ? authHeader.substring(7) : null;
  const cookieToken = readCookie(req);
  const token = cookieToken || (bearerToken && bearerToken !== "cookie-session" ? bearerToken : null);

  if (!token) {
    console.warn("⚠️ [AUTH] Request blocked: No token provided");
    return res.status(401).json({ error: "No token provided" });
  }

  try {
    const decoded = verifyToken(token);
    if (!decoded) {
      console.warn("⚠️ [AUTH] Request blocked: Invalid or expired token decoding");
      return res.status(401).json({ error: "Invalid token" });
    }

    // 🔹 Normalize user ID for consistent access
    const userId = decoded.userId || decoded._id || decoded.id;

    if (!userId) {
      console.warn("⚠️ [AUTH] Request blocked: Token missing user identifier fields");
      return res.status(401).json({ error: "Malformed token context" });
    }

    const userSnapshot = await db.collection("users").doc(String(userId)).get();
    if (!userSnapshot.exists) {
      return res.status(401).json({ error: "Account no longer exists" });
    }
    const currentUser = userSnapshot.data();
    const tokenVersion = Number(decoded.tokenVersion || 0);
    const currentTokenVersion = Number(currentUser.tokenVersion || 0);
    if (tokenVersion !== currentTokenVersion) {
      return res.status(401).json({ error: "Session expired" });
    }

    req.user = {
      ...decoded,
      role: currentUser.role,
      unitId: currentUser.unitId,
      email: currentUser.email,
      displayName: currentUser.displayName,
      tokenVersion: currentTokenVersion,
      _id: userId, // Always available as req.user._id
      id: userId,  // Also available as req.user.id
    };

    // Seamlessly migrate existing Bearer sessions to an HttpOnly cookie.
    if (!cookieToken && bearerToken) setSessionCookie(res, bearerToken);

    return next();
  } catch (err) {
    console.error("❌ [AUTH] Middleware processing crash:", err);
    return res.status(401).json({ error: "Authentication system failure" });
  }
}

// =======================================================
// Exports
// =======================================================
// Export the authentication middleware for use in routes
export default authMiddleware;
export const authenticateToken = authMiddleware;
