const jwt = require('jsonwebtoken');
const User = require('../models/User');

// 1. Is there a valid token? Attach the user to the request.
const protect = async (req, res, next) => {
    try {
        const header = req.headers.authorization;

        if (!header || !header.startsWith('Bearer ')) {
            return res.status(401).json({
                success: false,
                message: 'Not authorized, token missing'
            });
        }

        const token = header.split(' ')[1];
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        const user = await User.findById(decoded.id);

        if (!user) {
            return res.status(401).json({
                success: false,
                message: 'Not authorized, user no longer exists'
            });
        }

        req.user = user;
        next();

    } catch (error) {
        if (
            error.name === 'JsonWebTokenError' ||
            error.name === 'TokenExpiredError'
        ) {
            return res.status(401).json({
                success: false,
                message: 'Not authorized, invalid or expired token'
            });
        }

        console.error('Auth middleware error:', error);

        res.status(500).json({
            success: false,
            message: 'Authentication failed'
        });
    }
};

// 2. Is the logged-in user an admin?
const adminOnly = (req, res, next) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({
            success: false,
            message: 'Admin access required'
        });
    }

    next();
};

module.exports = { protect, adminOnly };