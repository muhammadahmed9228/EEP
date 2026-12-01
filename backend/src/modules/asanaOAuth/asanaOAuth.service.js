
const crypto = require("crypto");
const axios = require("axios");

const AsanaOAuth = require(
  "../../integrations/asana/asanaOAuth.model"
);

const {
  getConnectionStatus,
  disconnect,
  clearCache,
} = require("../../integrations/asana/asana.token");

const ApiError = require("../../utils/ApiError");

const AUTHORIZE_URL =
  "https://app.asana.com/-/oauth_authorize";
const TOKEN_URL = "https://app.asana.com/-/oauth_token";
const USER_ME_URL =
  "https://app.asana.com/api/1.0/users/me";

// In-memory state store (sufficient for single-instance).
const pendingStates = new Map();
const STATE_TTL = 10 * 60 * 1000; // 10 minutes

const getConfig = () => {
  const clientId = process.env.ASANA_CLIENT_ID;
  const clientSecret = process.env.ASANA_CLIENT_SECRET;
  const redirectUri =
    process.env.ASANA_REDIRECT_URI ||
    `http://localhost:${process.env.PORT || 5000}/api/v1/asana-oauth/callback`;

  if (!clientId || !clientSecret) {
    throw new ApiError(
      503,
      "Asana OAuth is not configured (ASANA_CLIENT_ID / ASANA_CLIENT_SECRET missing)"
    );
  }

  return { clientId, clientSecret, redirectUri };
};

const buildAuthorizeUrl = (actor) => {
  const { clientId, redirectUri } = getConfig();

  const state = crypto.randomBytes(32).toString("hex");

  pendingStates.set(state, {
    userId: actor._id.toString(),
    createdAt: Date.now(),
  });

  // Cleanup expired states.
  for (const [key, entry] of pendingStates) {
    if (Date.now() - entry.createdAt > STATE_TTL) {
      pendingStates.delete(key);
    }
  }

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    state,
  });

  return `${AUTHORIZE_URL}?${params.toString()}`;
};

const handleCallback = async (code, state) => {
  if (!code || !state) {
    throw new ApiError(400, "Missing code or state");
  }

  const pending = pendingStates.get(state);

  if (!pending) {
    throw new ApiError(
      400,
      "Invalid or expired OAuth state"
    );
  }

  pendingStates.delete(state);

  if (Date.now() - pending.createdAt > STATE_TTL) {
    throw new ApiError(400, "OAuth state has expired");
  }

  const { clientId, clientSecret, redirectUri } =
    getConfig();

  // Exchange code for tokens.
  let tokenData;

  try {
    const { data } = await axios.post(
      TOKEN_URL,
      new URLSearchParams({
        grant_type: "authorization_code",
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        code,
      }).toString(),
      {
        headers: {
          "Content-Type":
            "application/x-www-form-urlencoded",
        },
        timeout: 15000,
      }
    );

    tokenData = data;
  } catch (error) {
    console.error(
      "Asana token exchange failed:",
      error.response?.data || error.message
    );

    throw new ApiError(
      502,
      "Failed to exchange Asana authorization code"
    );
  }

  // Fetch the Asana user profile for display.
  let asanaUser = { gid: null, name: null };

  try {
    const { data: meData } = await axios.get(
      USER_ME_URL,
      {
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
        },
        params: { opt_fields: "gid,name,email" },
        timeout: 10000,
      }
    );

    asanaUser = meData.data || asanaUser;
  } catch {
    // Non-critical — proceed without profile info.
  }

  const expiresAt = new Date(
    Date.now() + tokenData.expires_in * 1000
  );

  // Upsert: replace any existing connection.
  clearCache();

  await AsanaOAuth.findOneAndUpdate(
    { singleton: "active" },
    {
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token,
      expiresAt,
      asanaUserGid: asanaUser.gid || null,
      asanaUserName: asanaUser.name || null,
      connectedBy: pending.userId,
    },
    { upsert: true, new: true }
  );

  return {
    asanaUser: asanaUser.name || "Unknown",
    expiresAt,
  };
};

const getStatus = async () => {
  return getConnectionStatus();
};

const disconnectAsana = async () => {
  await disconnect();
};

module.exports = {
  buildAuthorizeUrl,
  handleCallback,
  getStatus,
  disconnectAsana,
};
