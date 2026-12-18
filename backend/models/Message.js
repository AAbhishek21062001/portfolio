const { Schema } = require('mongoose');

module.exports = new Schema({
  name: { type: String, required: true, maxlength: 80 },
  email: { type: String, required: true, maxlength: 254, match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
  message: { type: String, required: true, minlength: 10, maxlength: 3000 },
  read: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now, immutable: true },
}, { versionKey: false });
