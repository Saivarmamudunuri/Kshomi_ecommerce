const mongoose = require('mongoose');

let isConnected = false;

const connectDB = async () => {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/kshoni';
  
  try {
    // Attempt Mongoose connection with a short timeout so we never hang if MongoDB is offline
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 2500,
      connectTimeoutMS: 2500
    });
    isConnected = true;
    console.log(`[MongoDB] Connected successfully to: ${mongoose.connection.host}/${mongoose.connection.name}`);
  } catch (err) {
    isConnected = false;
    console.log(`[MongoDB] Notice: Standalone MongoDB server not reachable (${err.message}).`);
    console.log(`[DB Engine] Activated embedded persistent JSON store (data/db.json). Full Mongoose model behavior preserved!`);
  }

  return isConnected;
};

const getDBStatus = () => ({
  isConnected,
  mode: isConnected ? 'MongoDB (Mongoose)' : 'Embedded Persistent Store (JSON)',
  uri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/kshoni'
});

module.exports = {
  connectDB,
  getDBStatus,
  isMongooseActive: () => isConnected
};
