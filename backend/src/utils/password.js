const crypto = require("crypto");
const { promisify } = require("util");

const scryptAsync = promisify(crypto.scrypt);
const KEY_LENGTH = 64;

const hashPassword = async (password) => {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = await scryptAsync(password, salt, KEY_LENGTH);
  return `scrypt$${salt}$${derived.toString("hex")}`;
};

const verifyPassword = async (password, storedHash) => {
  if (!storedHash || typeof storedHash !== "string") return false;

  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;

  const [, salt, hashHex] = parts;
  const expected = Buffer.from(hashHex, "hex");
  const actual = await scryptAsync(password, salt, KEY_LENGTH);

  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
};

const generateInviteToken = () => {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashInviteToken(rawToken);
  return { rawToken, tokenHash };
};

const hashInviteToken = (rawToken) => {
  return crypto
    .createHash("sha256")
    .update(String(rawToken))
    .digest("hex");
};

module.exports = {
  hashPassword,
  verifyPassword,
  generateInviteToken,
  hashInviteToken,
};
