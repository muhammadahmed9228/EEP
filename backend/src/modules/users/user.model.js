
const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    employeeId: {
      type: String,
      trim: true,
      unique: true,
      sparse: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    googleSub: {
      type: String,
      unique: true,
      sparse: true,
    },

    asanaUserGid: {
      type: String,
      unique: true,
      sparse: true,
    },

    asanaAccountType: {
      type: String,
      enum: ["admin", "member", "guest"],
      default: null,
    },

    picture: {
      type: String,
      default: null,
    },

    department: {
      type: String,
      trim: true,
      default: null,
    },

    designation: {
      type: String,
      trim: true,
      default: null,
    },

    joiningDate: {
      type: Date,
      default: null,
    },

    workSchedule: {
      type: String,
      trim: true,
      default: null,
    },

    role: {
      type: String,
      enum: ["superadmin", "admin", "employee"],
      default: "employee",
      required: true,
    },

    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
    },

    sessionVersion: {
      type: Number,
      default: 0,
      select: false,
    },

    passwordHash: {
      type: String,
      default: null,
      select: false,
    },

    inviteTokenHash: {
      type: String,
      default: null,
      select: false,
    },

    inviteTokenExpiresAt: {
      type: Date,
      default: null,
      select: false,
    },

    lastLoginAt: {
      type: Date,
      default: null,
    },

    asanaLastSyncedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

userSchema.index({ role: 1, status: 1 });
userSchema.index({ department: 1 });

module.exports = mongoose.model("User", userSchema);
