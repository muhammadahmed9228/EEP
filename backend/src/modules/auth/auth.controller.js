
const authService = require("./auth.service");
const userService = require("../users/user.service");

const {
  signAccessToken,
  setSessionCookie,
  clearSessionCookie,
} = require("../../utils/token");

const googleLogin = async (req, res) => {
  const user = await authService.loginWithGoogle(
    req.body?.credential
  );

  const token = signAccessToken(user);
  setSessionCookie(res, token);

  res.status(200).json({
    success: true,
    message: "Login successful",
    data: {
      user: userService.toPublicUser(user),
    },
  });
};

const devEmailLogin = async (req, res) => {
  const user = await authService.loginWithDevEmail(
    req.body?.email,
    req.body?.secret
  );

  const token = signAccessToken(user);
  setSessionCookie(res, token);

  res.status(200).json({
    success: true,
    message: "Development test login successful",
    data: {
      user: userService.toPublicUser(user),
    },
  });
};

const passwordLogin = async (req, res) => {
  const user = await authService.loginWithPassword(
    req.body?.email,
    req.body?.password
  );

  const token = signAccessToken(user);
  setSessionCookie(res, token);

  res.status(200).json({
    success: true,
    message: "Login successful",
    data: {
      user: userService.toPublicUser(user),
    },
  });
};

const setPassword = async (req, res) => {
  const user = await authService.setPasswordWithToken(
    req.body?.token,
    req.body?.password
  );

  const token = signAccessToken(user);
  setSessionCookie(res, token);

  res.status(200).json({
    success: true,
    message: "Password set successfully",
    data: {
      user: userService.toPublicUser(user),
    },
  });
};

const changePassword = async (req, res) => {
  const user = await authService.changePassword(
    req.user._id,
    req.body?.currentPassword,
    req.body?.newPassword,
    req.user.sessionVersion
  );

  const token = signAccessToken(user);
  setSessionCookie(res, token);

  res.status(200).json({
    success: true,
    message: "Password updated successfully",
  });
};

const getCurrentUser = (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      user: userService.toPublicUser(req.user),
    },
  });
};

const logout = async (req, res) => {
  // Invalidate the user's existing session tokens.
  req.user.sessionVersion += 1;
  await req.user.save();

  clearSessionCookie(res);

  res.status(200).json({
    success: true,
    message: "Logout successful",
  });
};

const checkAdminAccess = (req, res) => {
  res.status(200).json({
    success: true,
    message: "Authorized HR or CEO access",
  });
};

module.exports = {
  googleLogin,
  devEmailLogin,
  passwordLogin,
  setPassword,
  changePassword,
  getCurrentUser,
  logout,
  checkAdminAccess,
};
