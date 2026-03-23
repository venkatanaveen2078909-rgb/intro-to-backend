import { User } from "../models/user.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

// Cookie options — httpOnly so JS can't touch them, secure in production
const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
};

// Helper: generate both tokens and save the refresh token to the database
const generateTokens = async (userId) => {
    const user = await User.findById(userId);
    const accessToken = user.generateAccessToken();
    const refreshToken = user.generateRefreshToken();

    user.refreshToken = refreshToken;
    await user.save({ validateBeforeSave: false });

    return { accessToken, refreshToken };
};

// ─── REGISTER ────────────────────────────────────────────────────────────────
const registerUser = asyncHandler(async (req, res) => {
    const { username, email, password, fullName } = req.body;

    // Make sure nothing important is missing or just whitespace
    if ([username, email, password].some((field) => !field?.trim())) {
        throw new ApiError(400, "Username, email, and password are all required");
    }

    // Check if someone already has this email or username
    const existingUser = await User.findOne({
        $or: [{ email: email.toLowerCase() }, { username: username.toLowerCase() }],
    });

    if (existingUser) {
        throw new ApiError(
            409,
            existingUser.email === email.toLowerCase()
                ? "An account with this email already exists"
                : "This username is already taken"
        );
    }

    // Create the user — the model's pre-save hook handles password hashing
    const user = await User.create({
        username: username.toLowerCase(),
        email: email.toLowerCase(),
        password,
        fullName: fullName?.trim() || "",
    });

    // Don't send the password or refresh token back
    const createdUser = await User.findById(user._id).select(
        "-password -refreshToken"
    );

    return res
        .status(201)
        .json(new ApiResponse(201, createdUser, "Account created successfully!"));
});

// ─── LOGIN ───────────────────────────────────────────────────────────────────
const loginUser = asyncHandler(async (req, res) => {
    const { email, username, password } = req.body;

    if (!email && !username) {
        throw new ApiError(400, "Please provide your email or username");
    }
    if (!password) {
        throw new ApiError(400, "Password is required");
    }

    // Find the user by email or username — either works
    const user = await User.findOne({
        $or: [
            { email: email?.toLowerCase() },
            { username: username?.toLowerCase() },
        ],
    });

    if (!user) {
        throw new ApiError(404, "No account found with those details");
    }

    const isMatch = await user.isPasswordCorrect(password);
    if (!isMatch) {
        throw new ApiError(401, "Incorrect password — please try again");
    }

    const { accessToken, refreshToken } = await generateTokens(user._id);

    const loggedInUser = await User.findById(user._id).select(
        "-password -refreshToken"
    );

    return res
        .status(200)
        .cookie("accessToken", accessToken, cookieOptions)
        .cookie("refreshToken", refreshToken, cookieOptions)
        .json(
            new ApiResponse(
                200,
                { user: loggedInUser, accessToken, refreshToken },
                "Logged in successfully!"
            )
        );
});

// ─── LOGOUT ──────────────────────────────────────────────────────────────────
const logoutUser = asyncHandler(async (req, res) => {
    // Remove the refresh token from the database so it can't be reused
    await User.findByIdAndUpdate(
        req.user._id,
        { $unset: { refreshToken: 1 } },
        { new: true }
    );

    return res
        .status(200)
        .clearCookie("accessToken", cookieOptions)
        .clearCookie("refreshToken", cookieOptions)
        .json(new ApiResponse(200, {}, "Logged out successfully!"));
});

// ─── GET CURRENT USER ────────────────────────────────────────────────────────
const getCurrentUser = asyncHandler(async (req, res) => {
    // req.user is attached by the verifyJWT middleware
    return res
        .status(200)
        .json(new ApiResponse(200, req.user, "Here's your profile!"));
});

// ─── UPDATE PROFILE ──────────────────────────────────────────────────────────
const updateProfile = asyncHandler(async (req, res) => {
    const { fullName } = req.body;

    if (!fullName?.trim()) {
        throw new ApiError(400, "Please provide a name to update");
    }

    const user = await User.findByIdAndUpdate(
        req.user._id,
        { $set: { fullName: fullName.trim() } },
        { new: true }
    ).select("-password -refreshToken");

    return res
        .status(200)
        .json(new ApiResponse(200, user, "Profile updated successfully!"));
});

// ─── CHANGE PASSWORD ─────────────────────────────────────────────────────────
const changePassword = asyncHandler(async (req, res) => {
    const { oldPassword, newPassword } = req.body;

    if (!oldPassword || !newPassword) {
        throw new ApiError(400, "Both old and new passwords are required");
    }
    if (newPassword.length < 6) {
        throw new ApiError(400, "New password must be at least 6 characters");
    }

    const user = await User.findById(req.user._id);
    const isMatch = await user.isPasswordCorrect(oldPassword);

    if (!isMatch) {
        throw new ApiError(400, "Your old password is incorrect");
    }

    user.password = newPassword;
    await user.save({ validateBeforeSave: false });

    return res
        .status(200)
        .json(new ApiResponse(200, {}, "Password changed successfully!"));
});

export {
    registerUser,
    loginUser,
    logoutUser,
    getCurrentUser,
    updateProfile,
    changePassword,
};