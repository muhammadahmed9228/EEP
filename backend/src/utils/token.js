
const jwt = require("jsonwebtoken");

const COOKIE_NAME = "9xero_session";
const SESSION_SECONDS = 8 * 60 * 60;

const signAccessToken = (user) => {
  return jwt.sign(
    {
      sub: user._id.toString(),
      sv: user.sessionVersion,
    },
    process.env.JWT_SECRET,
    {
      algorithm: "HS256",
      expiresIn: SESSION_SECONDS,
      issuer: "9xero-people",
      audience: "9xero-portal",
    }
  );
};

const verifyAccessToken = (token) => {
  return jwt.verify(token, process.env.JWT_SECRET, {
    algorithms: ["HS256"],
    issuer: "9xero-people",
    audience: "9xero-portal",
  });
};

const isProduction = process.env.NODE_ENV === "production";

const cookieOptions = {
  httpOnly: true,
  secure: isProduction,
  // Cross-origin (Netlify -> Render) requires SameSite=None + Secure in production.
  sameSite: isProduction ? "none" : "lax",
  path: "/",
};

const setSessionCookie = (res, token) => {
  res.cookie(COOKIE_NAME, token, {
    ...cookieOptions,
    maxAge: SESSION_SECONDS * 1000,
  });
};

const clearSessionCookie = (res) => {
  res.clearCookie(COOKIE_NAME, cookieOptions);
};

module.exports = {
  COOKIE_NAME,
  signAccessToken,
  verifyAccessToken,
  setSessionCookie,
  clearSessionCookie,
};
