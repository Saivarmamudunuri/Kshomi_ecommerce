const mongoose = require('mongoose');
const { isMongooseActive } = require('../config/db');
const embeddedStore = require('../config/embeddedStore');

const ImpersonationAuditLogSchema = new mongoose.Schema({
  sessionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'ImpersonationSession',
    required: true,
    index: true
  },
  eventType: {
    type: String,
    enum: [
      'IMPERSONATION_STARTED',
      'IMPERSONATION_ACTION',
      'IMPERSONATION_BLOCKED_ACTION',
      'IMPERSONATION_EXITED',
      'IMPERSONATION_EXPIRED'
    ],
    required: true
  },
  adminId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  adminEmail: {
    type: String,
    required: true
  },
  adminName: {
    type: String,
    required: true
  },
  targetUserId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  targetUserEmail: {
    type: String,
    required: true
  },
  targetUserName: {
    type: String,
    required: true
  },
  reason: {
    type: String,
    required: true
  },
  method: {
    type: String,
    default: ''
  },
  path: {
    type: String,
    default: ''
  },
  statusCode: {
    type: Number,
    default: 200
  },
  detail: {
    type: String,
    default: ''
  },
  ipAddress: {
    type: String,
    default: ''
  },
  exitReason: {
    type: String,
    default: null
  },
  createdAt: {
    type: Date,
    default: Date.now,
    immutable: true
  }
});

// Enforce append-only immutability on Mongoose audit log collection
function blockAuditMutation() {
  throw new Error('ImpersonationAuditLog is append-only and cannot be modified or deleted.');
}

['updateOne', 'updateMany', 'findOneAndUpdate', 'replaceOne', 'deleteOne', 'deleteMany', 'findOneAndDelete'].forEach(
  (hook) => {
    ImpersonationAuditLogSchema.pre(hook, blockAuditMutation);
  }
);

const MongooseAuditLog =
  mongoose.models.ImpersonationAuditLog ||
  mongoose.model('ImpersonationAuditLog', ImpersonationAuditLogSchema);
const EmbeddedAuditLog = embeddedStore.createImpersonationAuditLogModel();

const ImpersonationAuditLogProxy = new Proxy(MongooseAuditLog, {
  get(target, prop) {
    if (isMongooseActive()) {
      return Reflect.get(target, prop);
    }
    return Reflect.get(EmbeddedAuditLog, prop);
  }
});

module.exports = ImpersonationAuditLogProxy;
