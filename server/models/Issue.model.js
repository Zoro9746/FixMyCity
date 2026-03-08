const mongoose = require("mongoose");

const issueSchema = new mongoose.Schema(
  {
    title:       { type: String, required: true, trim: true },
    description: { type: String, required: true },
    category: {
      type: String,
      required: true,
      enum: ["pothole","streetlight","garbage","water_leakage","fallen_tree","illegal_construction","other"],
    },
    photos: [{ type: String }],

    location: {
      type:        { type: String, enum: ["Point"], required: true },
      coordinates: { type: [Number], required: true }, // [lng, lat]
    },
    address: { type: String, required: true },
    zone:    { type: String, default: "" },

    status: {
      type: String,
      enum: ["pending","assigned","in_progress","resolved","rejected"],
      default: "pending",
    },

    severity:    { type: Number, default: 1, min: 1, max: 5 },
    priority:    { type: Number, default: 0 },
    upvotes:     [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    upvoteCount: { type: Number, default: 0 },

    reportedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },

    remarks:         { type: String, default: "" },
    resolutionPhoto: { type: String, default: "" },
    resolvedAt:      { type: Date },
  },
  { timestamps: true }
);

issueSchema.index({ location: "2dsphere" });
issueSchema.index({ status: 1, priority: -1 });
issueSchema.index({ reportedBy: 1 });

issueSchema.methods.recalcPriority = function () {
  const days = (Date.now() - this.createdAt.getTime()) / (1000 * 60 * 60 * 24);
  this.priority = Math.round(this.upvoteCount * 2 + this.severity * 10 + days * 1.5);
};

module.exports = mongoose.model("Issue", issueSchema);
