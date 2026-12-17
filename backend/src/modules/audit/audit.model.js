
const mongoose = require("mongoose");

const auditSchema = new mongoose.Schema(
    {
        actor: {
            userId: {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User",
                required: true,
            },
            name: String,
            email: String,
            role: String,
        },

        action: {
            type: String,
            enum: [
                "EMPLOYEE_CREATED",
                "EMPLOYEE_UPDATED",
                "EMPLOYEE_STATUS_CHANGED",
                "EMPLOYEES_IMPORTED",
                "GOAL_TEMPLATE_CREATED",
                "GOAL_TEMPLATE_DELETED",
                "GOAL_TEMPLATE_UPDATED",
                "GOAL_TEMPLATE_STATUS_CHANGED",
                "GOAL_PLAN_SUBMITTED",
                "GOAL_PLAN_RESUBMITTED",
                "GOAL_PLAN_APPROVED",
                "GOAL_PLAN_REJECTED",
                "GOAL_PROGRESS_UPDATED",
                "ATTENDANCE_CREATED",
                "ATTENDANCE_UPDATED",
                "ATTENDANCE_CORRECTION_REQUESTED",
                "ATTENDANCE_CORRECTION_APPROVED",
                "ATTENDANCE_CORRECTION_REJECTED",
            ],
            required: true,
        },

        target: {
            label: String,
            model: {
                type: String,
                enum: ["User", "GoalTemplate", "GoalPlan", "Attendance",
                    "AttendanceCorrection",],
                default: "User",
            },
            id: {
                type: mongoose.Schema.Types.ObjectId,
                refPath: "target.model",
                default: null,
            },
        },

        changes: [
            {
                field: String,
                oldValue: mongoose.Schema.Types.Mixed,
                newValue: mongoose.Schema.Types.Mixed,
            },
        ],

        metadata: {
            type: mongoose.Schema.Types.Mixed,
            default: {},
        },
    },
    {
        timestamps: true,
        versionKey: false,
    }
);

auditSchema.index({ createdAt: -1 });
auditSchema.index({ "target.id": 1, createdAt: -1 });
auditSchema.index({ "actor.userId": 1, createdAt: -1 });

module.exports = mongoose.model(
    "AuditLog",
    auditSchema
);
