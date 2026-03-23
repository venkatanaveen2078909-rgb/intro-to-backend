import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";

const app = express();

// ── Middleware ──────────────────────────────────────────────────────────────

// Allow cross-origin requests from your frontend
app.use(
    cors({
        origin: process.env.CORS_ORIGIN || "*",
        credentials: true,
    })
);

// Parse incoming JSON with a reasonable size limit
app.use(express.json({ limit: "16kb" }));

// Parse URL-encoded form data (e.g. HTML forms)
app.use(express.urlencoded({ extended: true, limit: "16kb" }));

// Serve static files from the public folder
app.use(express.static("public"));

// Parse cookies so we can read httpOnly JWTs
app.use(cookieParser());

// ── Routes ──────────────────────────────────────────────────────────────────
import userRouter from "./routes/user.route.js";

// All user-related endpoints live under /api/v1/users
app.use("/api/v1/users", userRouter);

// ── Health check ────────────────────────────────────────────────────────────
app.get("/", (req, res) => {
    res.json({ message: "Server is up and running!" });
});

// ── 404 handler ─────────────────────────────────────────────────────────────
app.use((req, res) => {
    res.status(404).json({ success: false, message: "Route not found" });
});

export default app;