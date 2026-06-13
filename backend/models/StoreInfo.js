const mongoose = require('mongoose');

const storeInfoSchema = new mongoose.Schema(
    {
        ownerName: { type: String, default: 'Prashant Sharma' },
        ownerImage: { type: String, default: null },          // /uploads/store/filename
        establishmentYear: { type: Number, default: 1997 },
        ownerContact: { type: String, default: '+91 70024 97670' },
        ownerEmail: { type: String, default: 'Prashantopticals@gmail.com' },
        punchline: {
            type: String,
            default: 'Seeing the world clearly — one pair at a time.',
        },
        description: {
            type: String,
            default:
                'Prashant Opticals has been a trusted name in eye care across Dibrugarh since 1997. ' +
                'Founded with a commitment to quality eyewear and compassionate care, we offer a handpicked ' +
                'range of prescription glasses, sunglasses, and contact lenses. We blend traditional values ' +
                'with modern optical technology so every customer walks out seeing — and looking — their best.',
        },
        location: {
            type: String,
            default: 'Near Srishti Hospital, Paltan Bazaar, Dibrugarh, Assam – 786005',
        },
        services: {
            type: [String],
            default: [
                'Prescription Eyeglasses',
                'Sunglasses',
                'Contact Lenses',
                'Eye Examination',
                'Children\'s Eyewear',
                'Frame Adjustments & Repairs',
            ],
        },
        storeImage: { type: String, default: null },           // /uploads/store/filename
        galleryImages: {
            type: [String],
            default: [],
        },
    },
    { timestamps: true }
);

// Singleton — always only one document
const StoreInfo = mongoose.model('StoreInfo', storeInfoSchema);
module.exports = StoreInfo;
