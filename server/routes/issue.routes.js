const express = require("express");
const router  = express.Router();
const { protect, authorize } = require("../middleware/auth.middleware");
const { upload } = require("../config/cloudinary");
const { validateIssue, validateStatus, validateAssign } = require("../middleware/validate.middleware");
const {
  createIssue, getIssues, getNearbyIssues, getAnalytics,
  getIssueById, upvoteIssue, assignIssue, updateStatus,
  deleteIssue, addComment, checkDuplicate,
} = require("../controllers/issue.controller");

router.get("/analytics",         protect, authorize("admin"),           getAnalytics);
router.get("/nearby",            protect,                               getNearbyIssues);
router.get("/check-duplicate",   protect, authorize("citizen"),         checkDuplicate);
router.get("/",                  protect,                               getIssues);
router.get("/:id",               protect,                               getIssueById);

router.post("/",
  protect, authorize("citizen"),
  upload.array("photos", 5),
  validateIssue,
  createIssue
);
router.post("/:id/comments",     protect,                               addComment);
router.patch("/:id/upvote",      protect, authorize("citizen"),         upvoteIssue);
router.patch("/:id/assign",      protect, authorize("admin"),           validateAssign, assignIssue);
router.patch("/:id/status",
  protect, authorize("worker","admin"),
  upload.single("resolutionPhoto"),
  validateStatus,
  updateStatus
);
router.delete("/:id",            protect, authorize("citizen","admin"), deleteIssue);

module.exports = router;
