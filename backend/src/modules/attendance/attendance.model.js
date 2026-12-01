
const mongoose = require("mongoose");

const attendanceSchema = new mongoose.Schema(
    {
        employee: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        date: {
            type: String,
            required: true,
            match: /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/,
        },

        checkIn: { type: Date, required: true },
        checkOut: { type: Date, default: null },

        hoursWorked: {
            type: Number,
            default: 0,
            min: 0,
            max: 24,
        },

        lateStatus: {
            type: String,
            enum: ["unknown", "on_time", "late"],
            default: "unknown",
        },

        source: {
            type: String,
            enum: ["hr_manual", "verified_import"],
            default: "hr_manual",
        },

        updatedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },
    },
    { timestamps: true }
);

attendanceSchema.index(
    { employee: 1, date: 1 },
    { unique: true }
);

attendanceSchema.index({ date: 1 });

const correctionSchema = new mongoose.Schema(
    {
        attendance: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Attendance",
            required: true,
        },

        employee: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        date: { type: String, required: true },

        baseUpdatedAt: {
            type: Date,
            required: true,
        },

        proposedCheckIn: {
            type: Date,
            required: true,
        },

        proposedCheckOut: {
            type: Date,
            default: null,
        },

        reason: {
            type: String,
            required: true,
            trim: true,
            maxlength: 1000,
        },

        status: {
            type: String,
            enum: ["pending", "approved", "rejected"],
            default: "pending",
        },

        reviewComment: {
            type: String,
            trim: true,
            default: "",
            maxlength: 1000,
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
    },
    { timestamps: true }
);

// One outstanding correction per attendance record.
correctionSchema.index(
    { attendance: 1 },
    {
        unique: true,
        partialFilterExpression: { status: "pending" },
    }
);

correctionSchema.index({
    status: 1,
    createdAt: -1,
});

module.exports = {
    Attendance: mongoose.model("Attendance", attendanceSchema),
    AttendanceCorrection: mongoose.model(
        "AttendanceCorrection",
        correctionSchema
    ),
};
