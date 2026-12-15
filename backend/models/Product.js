const mongoose = require('mongoose');
const { isMongooseActive } = require('../config/db');
const embeddedStore = require('../config/embeddedStore');

const ProductSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Please provide a product title'],
    trim: true,
    maxlength: [120, 'Title cannot exceed 120 characters']
  },
  description: {
    type: String,
    required: [true, 'Please provide a product description'],
    trim: true
  },
  category: {
    type: String,
    required: [true, 'Please specify a category'],
    enum: {
      values: ['Hand Bags', 'Carry Bags', 'Lunch Bags', 'Large Carry Bags'],
      message: '{VALUE} is not a valid bag category'
    }
  },
  price: {
    type: Number,
    required: [true, 'Please provide a price in INR'],
    min: [0, 'Price must be positive']
  },
  imageUrl: {
    type: String,
    required: [true, 'Please provide an image URL for the canvas/jute print']
  },
  amazonUrl: {
    type: String,
    required: [true, 'Please provide the Amazon purchase link']
  },
  likesCount: {
    type: Number,
    default: 0
  },
  salesCount: {
    type: Number,
    default: 0
  },
  isFeatured: {
    type: Boolean,
    default: false
  },
  badge: {
    type: String,
    default: ''
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Compile Mongoose Model
const MongooseProduct = mongoose.models.Product || mongoose.model('Product', ProductSchema);
const EmbeddedProduct = embeddedStore.createProductModel();

// Dynamic Model Proxy: Uses Mongoose when MongoDB is connected, else embedded JSON store
const ProductProxy = new Proxy(MongooseProduct, {
  get(target, prop) {
    if (isMongooseActive()) {
      return Reflect.get(target, prop);
    }
    return Reflect.get(EmbeddedProduct, prop);
  },
  construct(target, args) {
    if (isMongooseActive()) {
      return Reflect.construct(target, args);
    }
    const InstanceClass = EmbeddedProduct.create ? EmbeddedProduct : null;
    return new EmbeddedProduct.constructor(...args);
  }
});

// Support both `new Product(data)` and Model static methods
function Product(data) {
  if (isMongooseActive()) {
    return new MongooseProduct(data);
  }
  return EmbeddedProduct.create(data);
}
Object.setPrototypeOf(Product, ProductProxy);

module.exports = ProductProxy;
module.exports.ProductSchema = ProductSchema;
