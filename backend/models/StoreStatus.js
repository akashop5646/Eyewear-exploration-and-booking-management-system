const mongoose = require('mongoose');

const storeStatusSchema = new mongoose.Schema({
    isOpen: {
        type: Boolean,
        default: true,
    },
    adminOverride: {
        type: Boolean,
        default: false,  // false = auto-schedule is authoritative; true = use admin's isOpen
    },
    updatedBy: {
        type: String,
        default: 'admin',
    },
}, { timestamps: true });

module.exports = mongoose.model('StoreStatus', storeStatusSchema);
