const mongoose = require('mongoose');
const counterSchema = new mongoose.Schema(
    {
        service:{
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Service',
            required: true
        },

        queueDate:{
            type: Date,
            required: true
        },

        lastNumber:{
            type: Number,
            default: 0
        },
    }
);
// Ensure one counter per service per day
counterSchema.index(
    { service: 1, queueDate: 1 },
    { unique: true }
);

const Counter = mongoose.model('Counter', counterSchema);

module.exports = Counter;