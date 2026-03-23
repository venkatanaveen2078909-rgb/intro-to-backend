import dotenv from "dotenv";

// Load environment variables before anything else
dotenv.config({ path: "./.env" });

import connectDB from "./config/database.js";
import app from "./app.js";

const PORT = process.env.PORT || 8000;

const startServer = async () => {
    try {
        await connectDB();

        app.on("error", (error) => {
            console.error(" Express error:", error);
            throw error;
        });

        app.listen(PORT, () => {
            console.log(` Server is running at http://localhost:${PORT}`);
            console.log(` Environment: ${process.env.NODE_ENV || "development"}`);
        });
    } catch (error) {
        console.error(" Failed to start server:", error.message);
        process.exit(1);
    }
};

startServer();
