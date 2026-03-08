const Issue  = require("../models/Issue.model");
const User   = require("../models/User.model");
const Comment = require("../models/Comment.model");
const { sendNotification } = require("../utils/notify");
const { sendEmail }        = require("../utils/email");

// POST /api/issues
const createIssue = async (req, res) => {
  try {
    const io = req.app.get("io");
    const { title, description, category, address, zone, severity, lat, lng } = req.body;

    // #18 Duplicate detection — check for similar issue within 300m
    const nearby = await Issue.findOne({
      category,
      status: { $in: ["pending","assigned","in_progress"] },
      location: {
        $near: {
          $geometry: { type: "Point", coordinates: [parseFloat(lng), parseFloat(lat)] },
          $maxDistance: 300,
        },
      },
    }).select("_id title");

    if (nearby) {
      return res.status(409).json({
        message: "A similar issue already exists nearby.",
        duplicate: { id: nearby._id, title: nearby.title },
      });
    }

    const photos = req.files ? req.files.map((f) => f.path) : [];

    const issue = new Issue({
      title, description, category, address,
      zone: zone || "",
      severity: Number(severity) || 1,
      photos,
      location: { type: "Point", coordinates: [parseFloat(lng), parseFloat(lat)] },
      reportedBy: req.user._id,
    });
    issue.recalcPriority();
    await issue.save();
    await issue.populate("reportedBy", "name email");

    const admins = await User.find({ role: "admin", isActive: true });
    await Promise.all(
      admins.map((a) =>
        sendNotification(io, {
          userId: a._id,
          message: `New issue reported: "${title}"`,
          type: "new_issue",
          issueId: issue._id,
        })
      )
    );

    io.to("admin_room").emit("issue:new", issue);
    res.status(201).json(issue);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// GET /api/issues
const getIssues = async (req, res) => {
  try {
    const { status, category, zone, page = 1, limit = 15, myIssues, search } = req.query;
    const filter = {};

    if (status)   filter.status = status;
    if (category) filter.category = category;
    if (zone)     filter.zone = zone;

    // #15 Search by title or address
    if (search) {
      filter.$or = [
        { title:   { $regex: search, $options: "i" } },
        { address: { $regex: search, $options: "i" } },
      ];
    }

    if (req.user.role === "worker") filter.assignedTo = req.user._id;
    if (myIssues === "true")        filter.reportedBy = req.user._id;

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [issues, total] = await Promise.all([
      Issue.find(filter)
        .populate("reportedBy", "name email")
        .populate("assignedTo", "name email phone")
        .sort({ priority: -1, createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      Issue.countDocuments(filter),
    ]);

    res.json({ issues, total, pages: Math.ceil(total / parseInt(limit)), page: parseInt(page) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// GET /api/issues/nearby
const getNearbyIssues = async (req, res) => {
  try {
    const { lat, lng, radius = 8000 } = req.query;
    if (!lat || !lng) return res.status(400).json({ message: "lat and lng required" });

    const issues = await Issue.find({
      location: {
        $near: {
          $geometry: { type: "Point", coordinates: [parseFloat(lng), parseFloat(lat)] },
          $maxDistance: parseInt(radius),
        },
      },
    })
      .populate("reportedBy", "name")
      .limit(200);

    res.json(issues);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// GET /api/issues/analytics
const getAnalytics = async (req, res) => {
  try {
    const [statusCounts, categoryCounts, recentTrend, resolved, workerPerf] = await Promise.all([
      Issue.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      Issue.aggregate([{ $group: { _id: "$category", count: { $sum: 1 } } }]),
      Issue.aggregate([
        { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, count: { $sum: 1 } } },
        { $sort: { _id: -1 } },
        { $limit: 14 },
      ]),
      Issue.aggregate([
        { $match: { status: "resolved", resolvedAt: { $exists: true } } },
        { $project: { diff: { $subtract: ["$resolvedAt", "$createdAt"] } } },
        { $group: { _id: null, avgMs: { $avg: "$diff" } } },
      ]),
      // #20 Worker performance
      Issue.aggregate([
        { $match: { assignedTo: { $exists: true } } },
        { $group: {
          _id: "$assignedTo",
          total: { $sum: 1 },
          resolved: { $sum: { $cond: [{ $eq: ["$status","resolved"] }, 1, 0] } },
          avgResMs: { $avg: {
            $cond: [
              { $and: [{ $eq: ["$status","resolved"] }, { $ifNull: ["$resolvedAt", false] }] },
              { $subtract: ["$resolvedAt", "$createdAt"] },
              null,
            ]
          }},
        }},
        { $lookup: { from: "users", localField: "_id", foreignField: "_id", as: "worker" } },
        { $unwind: "$worker" },
        { $project: {
          name: "$worker.name",
          total: 1, resolved: 1,
          avgResolutionDays: { $round: [{ $divide: ["$avgResMs", 86400000] }, 1] },
        }},
        { $sort: { resolved: -1 } },
        { $limit: 10 },
      ]),
    ]);

    const total    = await Issue.countDocuments();
    const totalRes = await Issue.countDocuments({ status: "resolved" });

    res.json({
      statusCounts,
      categoryCounts,
      recentTrend: recentTrend.reverse(),
      totalIssues: total,
      totalResolved: totalRes,
      resolutionRate: total ? ((totalRes / total) * 100).toFixed(1) : 0,
      avgResolutionDays: resolved[0] ? (resolved[0].avgMs / 86400000).toFixed(1) : 0,
      workerPerformance: workerPerf,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// GET /api/issues/:id
const getIssueById = async (req, res) => {
  try {
    const issue = await Issue.findById(req.params.id)
      .populate("reportedBy", "name email phone")
      .populate("assignedTo",  "name email phone");
    if (!issue) return res.status(404).json({ message: "Issue not found" });

    // Also return comments
    const comments = await Comment.find({ issueId: issue._id })
      .populate("author", "name role")
      .sort({ createdAt: 1 });

    res.json({ ...issue.toObject(), comments });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// PATCH /api/issues/:id/upvote
const upvoteIssue = async (req, res) => {
  try {
    const io = req.app.get("io");
    const issue = await Issue.findById(req.params.id);
    if (!issue) return res.status(404).json({ message: "Issue not found" });

    const idx = issue.upvotes.indexOf(req.user._id);
    if (idx === -1) issue.upvotes.push(req.user._id);
    else            issue.upvotes.splice(idx, 1);

    issue.upvoteCount = issue.upvotes.length;
    issue.recalcPriority();
    await issue.save();

    io.emit("issue:upvoted", { issueId: issue._id, upvoteCount: issue.upvoteCount });
    res.json({ upvoteCount: issue.upvoteCount, voted: idx === -1 });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// PATCH /api/issues/:id/assign  [Admin] — supports re-assign (#13)
const assignIssue = async (req, res) => {
  try {
    const io = req.app.get("io");
    const { workerId } = req.body;

    const [issue, worker] = await Promise.all([
      Issue.findById(req.params.id).populate("reportedBy", "name email _id"),
      User.findById(workerId),
    ]);

    if (!issue)  return res.status(404).json({ message: "Issue not found" });
    if (!worker || worker.role !== "worker")
      return res.status(400).json({ message: "Invalid worker" });

    const isReassign = issue.assignedTo && issue.assignedTo.toString() !== workerId;
    issue.assignedTo = workerId;
    issue.status     = "assigned";
    await issue.save();
    await issue.populate("assignedTo", "name email phone");

    await Promise.all([
      sendNotification(io, {
        userId: workerId,
        message: isReassign
          ? `Issue re-assigned to you: "${issue.title}"`
          : `You have been assigned: "${issue.title}"`,
        type: "issue_assigned",
        issueId: issue._id,
      }),
      sendNotification(io, {
        userId: issue.reportedBy._id,
        message: `Your issue "${issue.title}" has been assigned to a field worker`,
        type: "status_update",
        issueId: issue._id,
      }),
      // #16 Email notification
      sendEmail({ to: issue.reportedBy.email, type: "issue_assigned", issue }),
    ]);

    io.emit("issue:assigned", { issueId: issue._id, workerId, status: "assigned" });
    res.json(issue);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// PATCH /api/issues/:id/status  [Worker, Admin]
const updateStatus = async (req, res) => {
  try {
    const io = req.app.get("io");
    const { status, remarks } = req.body;

    const issue = await Issue.findById(req.params.id)
      .populate("reportedBy", "_id name email");
    if (!issue) return res.status(404).json({ message: "Issue not found" });

    // #5 Workers can only update issues assigned to them
    if (req.user.role === "worker") {
      if (!issue.assignedTo || issue.assignedTo.toString() !== req.user._id.toString()) {
        return res.status(403).json({ message: "You can only update issues assigned to you" });
      }
    }

    issue.status = status;
    if (remarks) issue.remarks = remarks;
    if (status === "resolved") {
      issue.resolvedAt = new Date();
      if (req.file) issue.resolutionPhoto = req.file.path;
    }
    await issue.save();

    await Promise.all([
      sendNotification(io, {
        userId: issue.reportedBy._id,
        message: `Your issue "${issue.title}" is now ${status.replace("_"," ")}`,
        type: status === "resolved" ? "issue_resolved" : "status_update",
        issueId: issue._id,
      }),
      // #16 Email on resolve
      status === "resolved"
        ? sendEmail({ to: issue.reportedBy.email, type: "issue_resolved", issue })
        : sendEmail({ to: issue.reportedBy.email, type: "status_update",  issue }),
    ]);

    io.emit("issue:statusUpdate", { issueId: issue._id, status });
    res.json(issue);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// DELETE /api/issues/:id  (#14 — citizen deletes own issue)
const deleteIssue = async (req, res) => {
  try {
    const issue = await Issue.findById(req.params.id);
    if (!issue) return res.status(404).json({ message: "Issue not found" });

    // Citizens can only delete their own pending issues
    if (req.user.role === "citizen") {
      if (issue.reportedBy.toString() !== req.user._id.toString())
        return res.status(403).json({ message: "You can only delete your own issues" });
      if (issue.status !== "pending")
        return res.status(400).json({ message: "Cannot delete an issue that is already being worked on" });
    }

    await issue.deleteOne();
    await Comment.deleteMany({ issueId: issue._id });
    res.json({ message: "Issue deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// POST /api/issues/:id/comments  (#17)
const addComment = async (req, res) => {
  try {
    const io = req.app.get("io");
    const { text } = req.body;
    if (!text?.trim()) return res.status(400).json({ message: "Comment text required" });

    const issue = await Issue.findById(req.params.id);
    if (!issue) return res.status(404).json({ message: "Issue not found" });

    const comment = await Comment.create({
      issueId: issue._id,
      author: req.user._id,
      text: text.trim(),
    });
    await comment.populate("author", "name role");

    io.emit("issue:comment", { issueId: issue._id, comment });
    res.status(201).json(comment);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// GET /api/issues/check-duplicate
const checkDuplicate = async (req, res) => {
  try {
    const { lat, lng, category } = req.query;
    if (!lat || !lng || !category)
      return res.status(400).json({ message: "lat, lng and category required" });

    const nearby = await Issue.findOne({
      category,
      status: { $in: ["pending","assigned","in_progress"] },
      location: {
        $near: {
          $geometry: { type: "Point", coordinates: [parseFloat(lng), parseFloat(lat)] },
          $maxDistance: 300,
        },
      },
    }).select("_id title upvoteCount address");

    res.json({ duplicate: nearby || null });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

module.exports = {
  createIssue, getIssues, getNearbyIssues, getAnalytics,
  getIssueById, upvoteIssue, assignIssue, updateStatus,
  deleteIssue, addComment, checkDuplicate,
};
