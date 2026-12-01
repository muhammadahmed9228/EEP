
const mongoose = require("mongoose");

const asanaOAuthSchema = new mongoose.Schema(
  {
    // Only one active connection at a time (singleton).
    singleton: {
      type: String,
      default: "active",
      unique: true,
      immutable: true,
    },

    accessToken: {
      type: String,
      required: true,
    },

    refreshToken: {
      type: String,
      required: true,
    },

    expiresAt: {
      type: Date,
      required: true,
    },

    // The Asana user who authorized the connection.
    asanaUserGid: {
      type: String,
      default: null,
    },

    asanaUserName: {
      type: String,
      default: null,
    },

    // The 9Xero user who performed the OAuth connection.
    connectedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("AsanaOAuth", asanaOAuthSchema);
