
const mongoose = require("mongoose");

const goalTemplateSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    description: {
      type: String,
      trim: true,
      default: "",
      maxlength: 2000,
    },

    type: {
      type: String,
      enum: ["monthly", "quarterly"],
      required: true,
    },

    kpi: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    target: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },

    category: {
      type: String,
      trim: true,
      default: "",
      maxlength: 100,
    },

    status: {
      type: String,
      enum: ["active", "archived"],
      default: "active",
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },

    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  {
    timestamps: true,
    optimisticConcurrency: true,
  }
);

goalTemplateSchema.index({
  type: 1,
  status: 1,
  createdAt: -1,
});

goalTemplateSchema.index({ title: 1 });

module.exports = mongoose.model(
  "GoalTemplate",
  goalTemplateSchema
);
