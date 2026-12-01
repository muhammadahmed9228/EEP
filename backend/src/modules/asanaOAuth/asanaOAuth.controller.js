
const service = require("./asanaOAuth.service");

const connect = async (req, res) => {
  const url = service.buildAuthorizeUrl(req.user);

  res.status(200).json({
    success: true,
    data: { url },
  });
};

const callback = async (req, res) => {
  const { code, state } = req.query;

  await service.handleCallback(code, state);

  // Redirect to the frontend after successful connection.
  const clientUrl =
    process.env.CLIENT_URL?.split(",")[0]?.trim() ||
    "http://localhost:5173";

  res.redirect(
    `${clientUrl}/settings?asana=connected`
  );
};

const status = async (req, res) => {
  const result = await service.getStatus();

  res.status(200).json({
    success: true,
    data: result,
  });
};

const disconnect = async (req, res) => {
  await service.disconnectAsana();

  res.status(200).json({
    success: true,
    message: "Asana has been disconnected",
  });
};

module.exports = {
  connect,
  callback,
  status,
  disconnect,
};
