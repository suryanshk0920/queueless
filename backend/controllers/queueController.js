
const mongoose = require('mongoose');

const Service = require('../models/Service');
const Token = require('../models/Token');
const Counter = require('../models/Counter');

const joinQueue = async (req, res) => {
    try {
        // Step 1: Get service ID from request body
        const { serviceId, existingTokenId } = req.body;

        // Step 2: Validate service ID
        if (!mongoose.Types.ObjectId.isValid(serviceId)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid service ID'
            });
        }

        // Step 3: Check whether service exists
        const service = await Service.findById(serviceId);

        if (!service) {
            return res.status(404).json({
                success: false,
                message: 'Service not found'
            });
        }

        // Step 4: Check whether service is active
        if (!service.isActive) {
            return res.status(400).json({
                success: false,
                message: 'This service is currently inactive'
            });
        }

        // Step 5: Get today's date at midnight
        const queueDate = new Date();
        queueDate.setHours(0, 0, 0, 0);

        if (existingTokenId && mongoose.Types.ObjectId.isValid(existingTokenId)) {
            const existingToken = await Token.findById(existingTokenId);

            if (
                existingToken &&
                existingToken.queueDate.getTime() === queueDate.getTime() &&
                ['waiting', 'called'].includes(existingToken.status)
            ) {
                return res.status(400).json({
                    success: false,
                    message: 'You already have a token in the queue'
                });
            }
        }

        // Step 6: Atomically increment the counter
        const counter = await Counter.findOneAndUpdate(
            {
                service: serviceId,
                queueDate: queueDate
            },
            {
                $inc: { lastNumber: 1 }
            },
            {
                new: true,
                upsert: true
            }
        );

        // Step 7: Create a new token
        const token = await Token.create({
            service: serviceId,
            tokenNumber: counter.lastNumber,
            queueDate: queueDate
        });

        // Step 8: Send response
        res.status(201).json({
            success: true,
            message: 'Queue joined successfully',
            data: token
        });

    } catch (error) {
        console.error('Join queue error:', error);

        res.status(500).json({
            success: false,
            message: 'Failed to join queue'
        });
    }
};


const getQueue = async (req, res) => {
    try {
        // Get service ID from URL
        const { serviceId } = req.params;

        // Validate MongoDB ID
        if (!mongoose.Types.ObjectId.isValid(serviceId)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid service ID'
            });
        }

        // Check whether service exists
        const service = await Service.findById(serviceId);

        if (!service) {
            return res.status(404).json({
                success: false,
                message: 'Service not found'
            });
        }

        // Get today's date at midnight
        const queueDate = new Date();
        queueDate.setHours(0, 0, 0, 0);

        // Fetch today's tokens
        const tokens = await Token.find({
            service: serviceId,
            queueDate: queueDate
        }).sort({ tokenNumber: 1 });

        res.status(200).json({
            success: true,
            count: tokens.length,
            data: tokens
        });

    } catch (error) {
        console.error('Get queue error:', error);

        res.status(500).json({
            success: false,
            message: 'Failed to fetch queue'
        });
    }
};


const getTokenStatus = async (req, res) => {
    try {
        // Get token ID from URL
        const { tokenId } = req.params;

        // Validate MongoDB ID
        if (!mongoose.Types.ObjectId.isValid(tokenId)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid token ID'
            });
        }

        // Find token
        const token = await Token.findById(tokenId);

        if (!token) {
            return res.status(404).json({
                success: false,
                message: 'Token not found'
            });
        }

        const service = await Service.findById(token.service).select('name');

        // Find people ahead in the queue
        const peopleAhead = await Token.countDocuments({
            service: token.service,
            queueDate: token.queueDate,
            tokenNumber: { $lt: token.tokenNumber },
            status: { $in: ['waiting', 'called'] }
        });

        res.status(200).json({
            success: true,
            data: {
                tokenNumber: token.tokenNumber,
                status: token.status,
                peopleAhead: peopleAhead,
                serviceName: service ? service.name : ''
            }
        });

    } catch (error) {
        console.error('Get token status error:', error);

        res.status(500).json({
            success: false,
            message: 'Failed to fetch token status'
        });
    }
};


const cancelToken = async (req, res) => {
    try {
        // Get token ID from URL
        const { tokenId } = req.params;

        // Validate MongoDB ID
        if (!mongoose.Types.ObjectId.isValid(tokenId)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid token ID'
            });
        }

        // Find token
        const token = await Token.findById(tokenId);

        if (!token) {
            return res.status(404).json({
                success: false,
                message: 'Token not found'
            });
        }

        // Check whether token can be cancelled
        if (token.status !== 'waiting') {
            return res.status(400).json({
                success: false,
                message: 'Only waiting tokens can be cancelled'
            });
        }

        // Update token status
        token.status = 'cancelled';
        await token.save();

        res.status(200).json({
            success: true,
            message: 'Token cancelled successfully',
            data: token
        });

    } catch (error) {
        console.error('Cancel token error:', error);

        res.status(500).json({
            success: false,
            message: 'Failed to cancel token'
        });
    }
};

const callNextToken = async (req, res) => {
    try {
        const { serviceId } = req.params;

        // 1. Validate the ID format
        if (!mongoose.Types.ObjectId.isValid(serviceId)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid service ID'
            });
        }

        // 2. Check that the service exists
        const service = await Service.findById(serviceId);
        if (!service) {
            return res.status(404).json({
                success: false,
                message: 'Service not found'
            });
        }

        // 3. Today's queue date (local midnight, same as join/view queue)
        const queueDate = new Date();
        queueDate.setHours(0, 0, 0, 0);

        // 4. Find the earliest waiting token
        const nextToken = await Token.findOne({
            service: serviceId,
            queueDate: queueDate,
            status: 'waiting'
        }).sort({ tokenNumber: 1 });

        if (!nextToken) {
            return res.status(404).json({
                success: false,
                message: 'No waiting tokens'
            });
        }

        // 5. Update and save
        nextToken.status = 'called';
        await nextToken.save();

        // 6. Return the updated token
        return res.status(200).json({
            success: true,
            data: nextToken
        });
    } catch (error) {
        console.error('call next token error:', error);

        return res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

const completeToken = async (req, res) => {
    try {
        // Get token ID from URL
        const { tokenId } = req.params;

        // Validate MongoDB ID
        if (!mongoose.Types.ObjectId.isValid(tokenId)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid token ID'
            });
        }

        // Find token
        const token = await Token.findById(tokenId);

        if (!token) {
            return res.status(404).json({
                success: false,
                message: 'Token not found'
            });
        }

        // Only a called token can be completed
        if (token.status !== 'called') {
            return res.status(400).json({
                success: false,
                message: 'Only called tokens can be completed'
            });
        }

        // Update token status
        token.status = 'completed';
        await token.save();

        res.status(200).json({
            success: true,
            message: 'Token completed successfully',
            data: token
        });

    } catch (error) {
        console.error('Complete token error:', error);

        res.status(500).json({
            success: false,
            message: 'Failed to complete token'
        });
    }
};

const getAdminQueue = async (req, res) => {
    try {
        // Get service ID from URL
        const { serviceId } = req.params;

        // Validate MongoDB ID
        if (!mongoose.Types.ObjectId.isValid(serviceId)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid service ID'
            });
        }

        // Check whether service exists
        const service = await Service.findById(serviceId);

        if (!service) {
            return res.status(404).json({
                success: false,
                message: 'Service not found'
            });
        }

        // Get today's date at midnight
        const queueDate = new Date();
        queueDate.setHours(0, 0, 0, 0);

        // Fetch today's tokens
        const tokens = await Token.find({
            service: serviceId,
            queueDate: queueDate
        }).sort({ tokenNumber: 1 });

        // Currently serving: the lowest-numbered called token (or null)
        const currentlyServing =
            tokens.find(token => token.status === 'called') || null;

        // Count tokens by status
        const counts = {
            waiting: tokens.filter(t => t.status === 'waiting').length,
            called: tokens.filter(t => t.status === 'called').length,
            completed: tokens.filter(t => t.status === 'completed').length,
            cancelled: tokens.filter(t => t.status === 'cancelled').length
        };

        res.status(200).json({
            success: true,
            data: {
                service: {
                    _id: service._id,
                    name: service.name
                },
                currentlyServing: currentlyServing,
                counts: counts,
                tokens: tokens
            }
        });

    } catch (error) {
        console.error('Get admin queue error:', error);

        res.status(500).json({
            success: false,
            message: 'Failed to fetch admin queue'
        });
    }
};

module.exports = {
    joinQueue,
    getQueue,
    getTokenStatus,
    cancelToken,
    callNextToken,
    completeToken,
    getAdminQueue
};
