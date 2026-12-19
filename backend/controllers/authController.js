const User = require('../models/User');
const generateToken = require('../utils/generateToken');

const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        // Both must be non-empty strings
        if (
            typeof email !== 'string' ||
            typeof password !== 'string' ||
            !email.trim() ||
            !password
        ) {
            return res.status(400).json({
                success: false,
                message: 'Email and password are required'
            });
        }

        // Password is hidden by default, so ask for it explicitly
        const user = await User.findOne({
            email: email.trim().toLowerCase()
        }).select('+password');

        const passwordMatches = user && (await user.comparePassword(password));

        // Same message for unknown email and wrong password
        if (!passwordMatches) {
            return res.status(401).json({
                success: false,
                message: 'Invalid email or password'
            });
        }

        const token = generateToken(user);

        res.status(200).json({
            success: true,
            data: {
                token: token,
                user: {
                    _id: user._id,
                    name: user.name,
                    email: user.email,
                    role: user.role
                }
            }
        });

    } catch (error) {
        console.error('Login error:', error);

        res.status(500).json({
            success: false,
            message: 'Failed to log in'
        });
    }
};

const register = async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (
            typeof name !== 'string' ||
            typeof email !== 'string' ||
            typeof password !== 'string' ||
            !name.trim() ||
            !email.trim() ||
            !password
        ) {
            return res.status(400).json({
                success: false,
                message: 'Name, email and password are required'
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                success: false,
                message: 'Password must be at least 8 characters'
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const existing = await User.findOne({ email: normalizedEmail });

        if (existing) {
            return res.status(400).json({
                success: false,
                message: 'An account with this email already exists'
            });
        }

        const user = await User.create({
            name: name.trim(),
            email: normalizedEmail,
            password: password
        });

        const token = generateToken(user);

        res.status(201).json({
            success: true,
            data: {
                token: token,
                user: {
                    _id: user._id,
                    name: user.name,
                    email: user.email,
                    role: user.role
                }
            }
        });

    } catch (error) {
        console.error('Register error:', error);

        res.status(500).json({
            success: false,
            message: 'Failed to register'
        });
    }
};

module.exports = { login, register };