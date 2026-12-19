const mongoose = require('mongoose');
const tokenSchema = new mongoose.Schema(
    {
        service:{
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Service',
            required: true
        },

        tokenNumber:{
            type: Number,
            required: true
        },

        status:{
            type: String,
            enum: ["waiting", "called", "completed", "cancelled"],
            default: "waiting"
        },

        queueDate:{
            type: Date,
            required: true
        }
    },
    {
        timestamps:true
    }
);

const Token = mongoose.model('Token', tokenSchema);
module.exports = Token;