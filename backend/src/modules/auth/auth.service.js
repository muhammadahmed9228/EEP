
const googleClient = require("../../config/google");
const ApiError = require("../../utils/ApiError");
const User = require("../users/user.model");
const userService = require("../users/user.service");
const crypto = require("crypto");
const { approved, authoritativeGoogle } = require('../employees/employee.identity');
const { confirmGoogleReplacement } = require('../employees/employee.identity.service');
const {
  hashPassword,
  verifyPassword,
  hashInviteToken,
} = require("../../utils/password");

const loginWithDevEmail = async (email, secret) => {
  if (
    process.env.NODE_ENV !== "development" ||
    process.env.DEV_TEST_LOGIN_ENABLED !== "true" ||
    !process.env.DEV_TEST_LOGIN_SECRET
  ) {
    throw new ApiError(404, "Not found");
  }

  if (
    typeof email !== "string" ||
    typeof secret !== "string" ||
    !email.trim() ||
    !secret
  ) {
    throw new ApiError(400, "Test email and secret are required");
  }

  const expected = Buffer.from(process.env.DEV_TEST_LOGIN_SECRET);
  const received = Buffer.from(secret);

  if (
    expected.length !== received.length ||
    !crypto.timingSafeEqual(expected, received)
  ) {
    throw new ApiError(401, "Invalid test login credentials");
  }

  const user = await userService.findByEmail(
    email.toLowerCase().trim()
  );

  if (!user) {
    throw new ApiError(403, "Test user is not provisioned");
  }

  if (!approved(user)) {
    throw new ApiError(403, "Test user is inactive");
  }

  user.lastLoginAt = new Date();
  await user.save();

  return user.constructor
    .findById(user._id)
    .select("+sessionVersion");
};

const loginWithGoogle = async (credential) => {
  if (
    typeof credential !== "string" ||
    credential.length === 0
  ) {
    throw new ApiError(400, "Google credential is required");
  }

  let payload;

  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });

    payload = ticket.getPayload();
  } catch (error) {
    throw new ApiError(401, "Invalid Google credential");
  }

  if (
    !payload ||
    !payload.sub ||
    !payload.email ||
    payload.email_verified !== true
  ) {
    throw new ApiError(401, "Google email is not verified");
  }

  const email = payload.email.toLowerCase().trim();

  const user = await userService.findByEmail(email);

  if (!user) {
    const replacement = await confirmGoogleReplacement(email, payload);
    if (replacement) return replacement;
    throw new ApiError(
      403,
      "Your account is not authorized to access this portal"
    );
  }

  if (!approved(user)) {
    throw new ApiError(403, "Your account is inactive");
  }

  if (user.googleSub && user.googleSub !== payload.sub) {
    throw new ApiError(
      403,
      "Google account does not match the linked identity"
    );
  }

  if (!user.googleSub && !authoritativeGoogle(payload, email)) {
    throw new ApiError(403, 'Use your EEP password or request an invitation from HR');
  }

  try {
    const sessionUser = await User.findOneAndUpdate({ _id: user._id, email, status: 'active', eepAccessApproved: { $ne: false },
      $or: [{ googleSub: null }, { googleSub: payload.sub }],
    }, { $set: { googleSub: payload.sub, lastLoginAt: new Date(),
      ...(authoritativeGoogle(payload, email) ? { loginEmailVerifiedAt: user.loginEmailVerifiedAt || new Date() } : {}),
      ...(payload.picture ? { picture: payload.picture } : {}),
    } }, { new: true }).select('+sessionVersion');
    if (!sessionUser) throw new ApiError(409, 'Login identity changed. Sign in again.');
    return sessionUser;
  } catch (error) {
    if (error.code === 11000) {
      throw new ApiError(
        409,
        "Google identity is already associated with another account"
      );
    }
    throw error;
  }

};

const validatePasswordStrength = (password) => {
  if (typeof password !== "string" || password.length < 8) {
    throw new ApiError(
      400,
      "Password must be at least 8 characters long"
    );
  }
  if (password.length > 128) {
    throw new ApiError(400, "Password is too long");
  }
};

const loginWithPassword = async (email, password) => {
  if (
    typeof email !== "string" ||
    typeof password !== "string" ||
    !email.trim() ||
    !password
  ) {
    throw new ApiError(400, "Email and password are required");
  }

  const user = await User.findOne({
    email: email.toLowerCase().trim(),
  }).select("+passwordHash +sessionVersion");

  if (!user) {
    throw new ApiError(401, "Invalid email or password");
  }

  if (!approved(user)) {
    throw new ApiError(403, "Your account is inactive");
  }

  if (!user.passwordHash) {
    throw new ApiError(
      401,
      "Password not set yet. Ask HR/CEO for an invite link or sign in with Google."
    );
  }

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    throw new ApiError(401, "Invalid email or password");
  }

  user.lastLoginAt = new Date();
  await user.save();

  return user;
};

const setPasswordWithToken = async (rawToken, password) => {
  if (typeof rawToken !== "string" || !rawToken.trim()) {
    throw new ApiError(400, "Invite token is required");
  }

  validatePasswordStrength(password);

  const tokenHash = hashInviteToken(rawToken.trim());

  const user = await User.findOne({
    inviteTokenHash: tokenHash,
    inviteTokenExpiresAt: { $gt: new Date() },
  }).select("+passwordHash +inviteTokenHash +inviteTokenExpiresAt +sessionVersion");

  if (!user) {
    throw new ApiError(
      400,
      "Invite link is invalid or has expired. Please request a new one."
    );
  }

  if (!approved(user)) {
    throw new ApiError(403, "Your account is inactive");
  }

  const updated = await User.findOneAndUpdate({ _id: user._id, email: user.email, status: 'active', eepAccessApproved: { $ne: false },
    inviteTokenHash: tokenHash, inviteTokenExpiresAt: { $gt: new Date() },
  }, { $set: { passwordHash: await hashPassword(password), lastLoginAt: new Date() },
    $unset: { inviteTokenHash: '', inviteTokenExpiresAt: '' }, $inc: { sessionVersion: 1 },
  }, { new: true }).select('+sessionVersion');
  if (!updated) throw new ApiError(409, 'Invitation changed. Request a new link.');
  return updated;
};

const changePassword = async (
  actorId,
  currentPassword,
  newPassword,
  expectedSessionVersion
) => {
  validatePasswordStrength(newPassword);

  const user = await User.findById(actorId).select(
    "+passwordHash +sessionVersion"
  );

  if (!approved(user) || user.sessionVersion !== expectedSessionVersion) {
    throw new ApiError(401, "Account unavailable");
  }

  if (user.passwordHash) {
    if (typeof currentPassword !== "string" || !currentPassword) {
      throw new ApiError(400, "Current password is required");
    }

    const valid = await verifyPassword(
      currentPassword,
      user.passwordHash
    );
    if (!valid) {
      throw new ApiError(401, "Current password is incorrect");
    }
  }

  const updated = await User.findOneAndUpdate({ _id: actorId, email: user.email, status: 'active', eepAccessApproved: { $ne: false },
    passwordHash: user.passwordHash || null,
    sessionVersion: user.sessionVersion === 0 ? { $in: [0, null] } : user.sessionVersion,
  }, { $set: { passwordHash: await hashPassword(newPassword) }, $inc: { sessionVersion: 1 } }, { new: true }).select('+sessionVersion');
  if (!updated) throw new ApiError(409, 'Credentials changed. Sign in again.');
  return updated;
};

module.exports = {
  loginWithGoogle,
  loginWithDevEmail,
  loginWithPassword,
  setPasswordWithToken,
  changePassword,
};
