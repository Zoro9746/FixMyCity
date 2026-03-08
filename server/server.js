const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const mongoose = require("mongoose");
const cors = require("cors");
const dotenv = require("dotenv");
const rateLimit = require("express-rate-limit");

dotenv.config();

// #25 Validate required env vars at startup
const REQUIRED_ENV = ["MONGO_URI", "JWT_SECRET", "CLIENT_URL"];
const missing = REQUIRED_ENV.filter((k) => !process.env[k]);
if (missing.length) {
  console.error("Missing required env vars: " + missing.join(", "));
  console.error("Copy .env.example to .env and fill in the values.");
  process.exit(1);
}

// #6 Enforce JWT secret length
if (process.env.JWT_SECRET.length < 32) {
  console.error("JWT_SECRET must be at least 32 characters long.");
  process.exit(1);
}

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: process.env.CLIENT_URL, methods: ["GET","POST","PATCH","DELETE"], credentials: true },
});

// Middleware
app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

// #7 Rate limiting - strict on auth, generous on others
app.use("/api/auth", rateLimit({
  windowMs: 15 * 60 * 1000, max: 20,
  message: { message: "Too many attempts. Try again in 15 minutes." },
}));
app.use("/api", rateLimit({
  windowMs: 15 * 60 * 1000, max: 300,
  message: { message: "Too many requests. Please slow down." },
}));

app.set("io", io);

// Routes
app.use("/api/auth",          require("./routes/auth.routes"));
app.use("/api/issues",        require("./routes/issue.routes"));
app.use("/api/users",         require("./routes/user.routes"));
app.use("/api/notifications", require("./routes/notification.routes"));
app.get("/api/health", (req, res) => res.json({ status: "ok", uptime: process.uptime() }));

// 404
app.use((req, res) => res.status(404).json({ message: "Route not found" }));

// #23 Global error handler
app.use((err, req, res, next) => {
  console.error("Unhandled error:", err.stack);
  res.status(err.status || 500).json({ message: err.message || "Something went wrong." });
});

require("./socket/socket")(io);

mongoose.connect(process.env.MONGO_URI)
  .then(() => {
    console.log("MongoDB connected");
    const PORT = process.env.PORT || 5000;
    server.listen(PORT, () => console.log("Server running on http://localhost:" + PORT));
  })
  .catch((err) => { console.error("MongoDB error:", err.message); process.exit(1); });
