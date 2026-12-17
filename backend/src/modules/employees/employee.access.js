// Expose setup state only, never credential or invite-token values.
module.exports = (user) => ({
  passwordSet: Boolean(user.passwordHash),
  googleLinked: Boolean(user.googleSub),
  lastLoginAt: user.lastLoginAt || null,
  inviteExpiresAt: user.inviteTokenExpiresAt || null,
  inviteStatus: user.inviteTokenExpiresAt
    ? new Date(user.inviteTokenExpiresAt).getTime() > Date.now() ? "pending" : "expired"
    : "none",
});
