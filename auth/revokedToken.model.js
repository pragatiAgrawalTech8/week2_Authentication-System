import mongoose from 'mongoose';

const revokedTokenSchema = new mongoose.Schema({
  // Unique id of the JWT (the "jti" claim)
  jti: {
    type: String,
    required: true,
    unique: true
  },
  // When the token would have expired anyway
  expiresAt: {
    type: Date,
    required: true
  }
});

// TTL index: MongoDB deletes the document automatically once expiresAt has passed
revokedTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const RevokedToken = mongoose.model('RevokedToken', revokedTokenSchema);

export default RevokedToken;