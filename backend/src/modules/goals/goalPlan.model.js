
const mongoose = require("mongoose");

const selectedGoalSchema = new mongoose.Schema(
  {
    templateId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "GoalTemplate",
      required: true,
    },

    // Snapshot of the library template.
    title: { type: String, required: true },
    description: { type: String, default: "" },
    kpi: { type: String, required: true },
    target: { type: String, required: true },
    category: { type: String, default: "" },

    weight: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },

    progressPct: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },

    comment: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },

    updatedAt: {
      type: Date,
      default: null,
    },
  },
  { _id: false }
);

const goalPlanSchema = new mongoose.Schema(
  {
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },

    type: {
      type: String,
      enum: ["monthly", "quarterly"],
      required: true,
      immutable: true,
    },

    period: {
      type: String,
      required: true,
      immutable: true,
    },

    goals: {
      type: [selectedGoalSchema],
      required: true,
    },

    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
    },

    reviewComment: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },

    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    reviewedAt: {
      type: Date,
      default: null,
    },

    revision: {
      type: Number,
      default: 1,
    },
  },
  {
    timestamps: true,
    optimisticConcurrency: true,
  }
);

goalPlanSchema.index(
  { employee: 1, type: 1, period: 1 },
  { unique: true }
);

goalPlanSchema.index({
  status: 1,
  type: 1,
  createdAt: -1,
});

module.exports = mongoose.model(
  "GoalPlan",
  goalPlanSchema
);
