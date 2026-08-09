const mongoose = require("mongoose");

const taskSchema = new mongoose.Schema({
    taskName: {
        type: String,
        required: true
    },
    description: {
        type: String,
        default: ""
    },
    duedate: {
        type: Date,
        required: true
    },
    status: {
        type: String,
        default: "pending"
    },
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "taskusers"
    }
}, {
    timestamps: true
});

module.exports = mongoose.model("tasks", taskSchema);