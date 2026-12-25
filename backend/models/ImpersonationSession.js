const mongoose = require('mongoose');
const { isMongooseActive } = require('../config/db');
const embeddedStore = require('../config/embeddedStore');

const ImpersonationSessionSchema = new mongoose.Schema({
  adminId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  targetUserId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  tokenHash: {
    type: String,
    required: true,
    index: true
  },
  reason: {
    type: String,
    required: true,
    trim: true,
    minlength: 10,
    maxlength: 500
  },
  readOnly: {
    type: Boolean,
    default: true
  },
  status: {
    type: String,
    enum: ['active', 'ended', 'expired'],
    default: 'active'
  },
  ipAddress: {
    type: String,
    default: ''
  },
  userAgent: {
    type: String,
    default: ''
  },
  startedAt: {
    type: Date,
    default: Date.now
  },
  expiresAt: {
    type: Date,
    required: true
  },
  endedAt: {
    type: Date,
    default: null
  },
  exitReason: {
    type: String,
    default: null
  }
});

const MongooseSession =
  mongoose.models.ImpersonationSession ||
  mongoose.model('ImpersonationSession', ImpersonationSessionSchema);
const EmbeddedSession = embeddedStore.createImpersonationSessionModel();

const ImpersonationSessionProxy = new Proxy(MongooseSession, {
  get(target, prop) {
    if (isMongooseActive()) {
      return Reflect.get(target, prop);
    }
    return Reflect.get(EmbeddedSession, prop);
  }
});

module.exports = ImpersonationSessionProxy;
