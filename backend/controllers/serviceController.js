const Service = require('../models/Service');
const Token = require('../models/Token');
const mongoose = require('mongoose');

// Get all services
const getServices = async (req, res) => {
    try {
        const services = await Service.find();

        const queueDate = new Date();
        queueDate.setHours(0, 0, 0, 0);

        const data = [];

        for (const service of services) {
            const waitingCount = await Token.countDocuments({
                service: service._id,
                queueDate: queueDate,
                status: 'waiting'
            });

            data.push({
                ...service.toObject(),
                waitingCount: waitingCount
            });
        }

        res.status(200).json({
            success: true,
            count: data.length,
            data: data
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to fetch services"
        });
    }
};


// Create a new service
const createService = async (req, res) => {
    try {
        const { name, description } = req.body;

        // Validate input
        if (
            typeof name !== 'string' ||
            typeof description !== 'string' ||
            !name.trim() ||
            !description.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid name and description are required"
            });
        }

        // Create service in MongoDB
        const newService = await Service.create({
            name: name.trim(),
            description: description.trim()
        });

        res.status(201).json({
            success: true,
            data: newService
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to create service"
        });
    }
};


// Update a Service
const updateService = async(req, res) => {
    try{
        const {id} = req.params;
        const {name, description, isActive} = req.body;

        if(!mongoose.Types.ObjectId.isValid(id)){
            return res.status(400).json({
                success: false,
                message: "Invalid service ID"
            });
        }

        const updates = {};

        if (name !== undefined){
            if(typeof name!=='string' || !name.trim()){
                return res.status(400).json({
                    success:false,
                    message: "Name must be a valid string"
                });
            }
            updates.name = name.trim();
        }

        if(description !== undefined){
            if(typeof description !== 'string' || !description.trim()){
                return res.status(400).json({
                    success:false,
                    message: "Description must be a valid string"
                });
            }
            updates.description = description.trim();
        }

        if (isActive !== undefined){
            if(typeof isActive !== 'boolean'){
                return res.status(400).json({
                    success:false,
                    message: "isActive must be a boolean"
                });
            }
            updates.isActive = isActive;
        }

         if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                success: false,
                message: "Provide at least one field to update"
            });
        }

        const updatedService = await Service.findByIdAndUpdate(
            id,
            updates,
            {
                new: true,
                runValidators: true
            }
        );

        if (!updatedService) {
            return res.status(404).json({
                success: false,
                message: "Service not found"
            });
        }

        res.status(200).json({
            success: true,
            data: updatedService
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to update service"
        });
    }
};

// Delete a service
const deleteService = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid service ID"
            });
        }

        const deletedService = await Service.findByIdAndDelete(id);

        if (!deletedService) {
            return res.status(404).json({
                success: false,
                message: "Service not found"
            });
        }

        res.status(200).json({
            success: true,
            message: "Service deleted successfully"
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to delete service"
        });
    }
};

module.exports = {
    getServices,
    createService,
    updateService,
    deleteService
};