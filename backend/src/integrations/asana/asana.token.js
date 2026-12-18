
const axios = require("axios");
const AsanaOAuth = require("./asanaOAuth.model");
const ApiError = require("../../utils/ApiError");
const { clearReadCaches } = require('../../utils/readCache');

const TOKEN_URL = "https://app.asana.com/-/oauth_token";

// Buffer: refresh 5 minutes before actual expiry.
const EXPIRY_BUFFER_MS = 5 * 60 * 1000;

let cachedToken = null;
let cachedExpiresAt = null;

const clearCache = () => {
  clearReadCaches();
  cachedToken = null;
  cachedExpiresAt = null;
};

const refreshAccessToken = async (record) => {
  const clientId = process.env.ASANA_CLIENT_ID;
  const clientSecret = process.env.ASANA_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new ApiError(
      503,
      "Asana OAuth client credentials are not configured"
    );
  }

  try {
    const { data } = await axios.post(
      TOKEN_URL,
      new URLSearchParams({
        grant_type: "refresh_token",
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: record.refreshToken,
      }).toString(),
      {
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        timeout: 15000,
      }
    );

    const expiresAt = new Date(
      Date.now() + data.expires_in * 1000
    );

    record.accessToken = data.access_token;
    record.expiresAt = expiresAt;

    // Asana may rotate the refresh token.
    if (data.refresh_token) {
      record.refreshToken = data.refresh_token;
    }

    await record.save();

    cachedToken = record.accessToken;
    cachedExpiresAt = record.expiresAt;

    return record.accessToken;
  } catch (error) {
    clearCache();

    console.error(
      "Asana OAuth refresh failed:",
      { status: error.response?.status || null }
    );

    throw new ApiError(
      502,
      "Asana credentials or task permissions are invalid"
    );
  }
};

/**
 * Returns a valid Asana access token.
 *
 * Priority:
 *  1. OAuth token from the database (auto-refreshes).
 *  2. Legacy PAT from ASANA_ACCESS_TOKEN env var.
 */
const loadAccessToken = async () => {
  // Fast path: in-memory cache is still valid.
  if (
    cachedToken &&
    cachedExpiresAt &&
    new Date(cachedExpiresAt).getTime() - Date.now() >
      EXPIRY_BUFFER_MS
  ) {
    return cachedToken;
  }

  // Try OAuth token from DB.
  const record = await AsanaOAuth.findOne({
    singleton: "active",
  });

  if (record) {
    const remaining =
      new Date(record.expiresAt).getTime() - Date.now();

    if (remaining > EXPIRY_BUFFER_MS) {
      cachedToken = record.accessToken;
      cachedExpiresAt = record.expiresAt;
      return record.accessToken;
    }

    // Token is expired or about to expire — refresh it.
    return refreshAccessToken(record);
  }

  // Fallback to legacy PAT from environment.
  if (process.env.ASANA_ACCESS_TOKEN) {
    return process.env.ASANA_ACCESS_TOKEN;
  }

  throw new ApiError(
    503,
    "Asana is not connected. An admin must connect Asana from Settings."
  );
};

let pendingToken = null;
const getAccessToken = () => {
  if (!pendingToken) {
    const operation = loadAccessToken().finally(() => { if (pendingToken === operation) pendingToken = null; });
    pendingToken = operation;
  }
  return pendingToken;
};

/**
 * Returns the current connection status (for the frontend).
 */
const getConnectionStatus = async () => {
  const record = await AsanaOAuth.findOne({
    singleton: "active",
  })
    .populate("connectedBy", "name email")
    .lean();

  if (record) {
    return {
      connected: true,
      method: "oauth",
      asanaUser: record.asanaUserName || null,
      connectedBy: record.connectedBy || null,
      connectedAt: record.createdAt,
      expiresAt: record.expiresAt,
    };
  }

  if (process.env.ASANA_ACCESS_TOKEN) {
    return {
      connected: true,
      method: "pat",
      asanaUser: null,
      connectedBy: null,
      connectedAt: null,
      expiresAt: null,
    };
  }

  return { connected: false, method: null };
};

/**
 * Remove the stored OAuth connection.
 */
const disconnect = async () => {
  await AsanaOAuth.deleteOne({ singleton: "active" });
  clearCache();
};

module.exports = {
  getAccessToken,
  getConnectionStatus,
  disconnect,
  clearCache,
};
