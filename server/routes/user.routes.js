const express = require("express");
const router  = express.Router();
const { protect, authorize } = require("../middleware/auth.middleware");
const { getWorkers, createUser, toggleUser, getStats } = require("../controllers/user.controller");

router.get("/workers",       protect, authorize("admin"), getWorkers);
router.get("/stats",         protect, authorize("admin"), getStats);
router.post("/",             protect, authorize("admin"), createUser);
router.patch("/:id/toggle",  protect, authorize("admin"), toggleUser);

module.exports = router;
