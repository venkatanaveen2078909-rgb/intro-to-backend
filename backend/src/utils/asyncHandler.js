// This little wrapper saves us from writing try-catch in every controller
// Just wrap your async function and errors will flow to Express automatically
const asyncHandler = (fn) => async (req, res, next) => {
    try {
        await fn(req, res, next);
    } catch (error) {
        res.status(error.statusCode || 500).json({
            success: false,
            message: error.message,
        });
    }
};

export { asyncHandler };
