const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
  },
  description: {
    type: String,
    default: '',
  },
  brand: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Brand',
  },
  price: {
    type: Number,
    required: true,
  },
  category: {
    type: String,
    required: true,
    enum: ['Eyeglasses', 'Sunglasses', 'Kids Glasses'],
  },
  gender: {
    type: String,
    enum: ['Men', 'Women', 'Unisex'],
    default: 'Unisex',
  },
  images: [{
    type: String,
  }],
  inStock: {
    type: Boolean,
    default: true,
  },
  isPowerSupported: {
    type: Boolean,
    default: true,
  },
  isHighDemand: {
    type: Boolean,
    default: false,
  },
  discountPercentage: {
    type: Number,
    default: 0,
  },
  frameColour: { type: [String], required: true },
  weightGroup: {
    type: String,
    enum: ['Light', 'Average', 'Heavy'],
    default: 'Average',
  },
  material: {
    type: String,
    enum: ['Stainless Steel', 'Plastic', 'Titanium', 'Acetate', 'TR90', 'Polycarbonate', 'Metal', 'Mixed'],
    default: 'Stainless Steel',
  },
  frameStyle: {
    type: String,
    enum: ['Premium', 'Youth', 'Classic', 'Vintage', 'Sport', 'Minimalist', 'Professional'],
    default: 'Premium',
  },
  condition: {
    type: String,
    enum: ['New', 'Refurbished', 'Display Model'],
    default: 'New',
  },
  frameShape: {
    type: String,
    enum: ['Rectangle', 'Round', 'Oval', 'Aviator', 'Wayfarer', 'Geometric', 'Cat Eye', 'Square', 'Hexagon'],
  },
  frameType: {
    type: String,
    enum: ['Full Rim', 'Half Rim', 'Rimless'],
    default: 'Full Rim',
  },
  countryOfOrigin: {
    type: String,
    enum: ['India', 'Italy', 'China', 'Japan', 'USA', 'Germany', 'France'],
    default: 'India',
  },
}, {
  timestamps: true,
});

module.exports = mongoose.model('Product', productSchema);
