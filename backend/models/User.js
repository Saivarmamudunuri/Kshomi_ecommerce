const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { isMongooseActive } = require('../config/db');
const embeddedStore = require('../config/embeddedStore');

const UserSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Please enter your full name'],
    trim: true
  },
  email: {
    type: String,
    required: [true, 'Please enter a valid email'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Please provide a valid email address']
  },
  password: {
    type: String,
    required: [true, 'Please provide a secure password'],
    minlength: [6, 'Password must be at least 6 characters']
  },
  role: {
    type: String,
    enum: ['user', 'admin'],
    default: 'user'
  },
  favorites: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product'
    }
  ],
  wishlist: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product'
    }
  ],
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Password hashing pre-save hook for Mongoose
UserSchema.pre('save', async function () {
  if (!this.isModified('password') || (this.password && this.password.startsWith('$2'))) {
    return;
  }
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

// Password comparison method
UserSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

// Remove password from JSON
UserSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.password;
  return obj;
};

// Compile Mongoose Model
const MongooseUser = mongoose.models.User || mongoose.model('User', UserSchema);
const EmbeddedUser = embeddedStore.createUserModel();

// Dynamic Model Proxy
const UserProxy = new Proxy(MongooseUser, {
  get(target, prop) {
    if (isMongooseActive()) {
      return Reflect.get(target, prop);
    }
    return Reflect.get(EmbeddedUser, prop);
  }
});

module.exports = UserProxy;
module.exports.UserSchema = UserSchema;
