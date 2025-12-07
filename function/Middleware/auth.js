// Middleware/auth.js

// =======================================================
// Imports
// =======================================================
// Import the verifyToken function for JWT validation
import { verifyToken } from "../config/jwt.js";

// =======================================================
// Authentication Middleware
// =======================================================
// Express middleware to authenticate requests using JWT tokens.
// - Extracts the token from the Authorization header.
// - Verifies the token and decodes user information.
// - Normalizes the user ID for consistent access in req.user.
// - Attaches the user object to the request for downstream handlers.
// - Responds with 401 if the token is missing or invalid.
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

  // 🔹 Normalize user ID for consistent access
  const userId = decoded.userId || decoded._id || decoded.id;

  req.user = {
    ...decoded,
    _id: userId, // Always available as req.user._id
    id: userId,  // Also available as req.user.id
  };

  next();
}

// =======================================================
// Exports
// =======================================================
// Export the authentication middleware for use in routes
export default authMiddleware;
export const authenticateToken = authMiddleware;