const { Schema } = require('mongoose');

// Only the server can provision this account. Sessions never store the raw cookie.
module.exports = new Schema({
  _id: { type: String, enum: ['owner'] },
  email: { type: String, required: true, maxlength: 254, match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
  salt: { type: String, required: true },
  passwordHash: { type: String, required: true },
  sessionHash: String,
  expiresAt: Date,
  seeded: { type: Boolean, default: false },
}, { versionKey: false });
