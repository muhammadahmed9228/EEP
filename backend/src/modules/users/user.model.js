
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

    asanaWorkspaceGid: { type: String },
    asanaSyncStatus: { type: String, enum: ["Linked", "Unlinked"] },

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

    attendanceIdentityEmail: { type: String, default: null, trim: true, lowercase: true },
    attendanceEmployeeId: { type: String },
    companyEmail: { type: String, trim: true, lowercase: true },
    personalEmail: { type: String, trim: true, lowercase: true },
    asanaEmail: { type: String, trim: true, lowercase: true },
    pendingLoginEmail: { type: String, trim: true, lowercase: true },
    pendingLoginExpiresAt: Date,
    loginEmailVerifiedAt: Date,
    identityRevision: { type: Number, default: 0 },
    identityManaged: { type: Boolean, default: false },
    eepAccessApproved: { type: Boolean, default: true },
    attendanceIdentityReviewedAt: Date,
    attendanceIdentityReviewRequired: { type: Boolean, default: false },
    attendanceAccessRevision: { type: Number, default: 0 },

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

// Older records can contain a portal role in the separate Asana metadata field.
// Repair only an unchanged value loaded from storage; new invalid assignments
// must still fail validation. Unknown Asana permissions remain unknown (null).
userSchema.pre("validate", function () {
  if (
    !this.isNew &&
    !this.isModified("asanaAccountType") &&
    this.asanaAccountType != null &&
    !["admin", "member", "guest"].includes(this.asanaAccountType)
  ) {
    this.asanaAccountType = null;
  }
});

userSchema.index({ role: 1, status: 1 });
userSchema.index({ department: 1 });

module.exports = mongoose.model("User", userSchema);
