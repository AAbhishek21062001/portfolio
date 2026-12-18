const { Schema } = require('mongoose');

const visuals = ['vision', 'transit', 'quiz', 'code'];

function isProjectLink(value, github = false) {
  if (!value) return true;
  if (value.length > 500 || /[\s\\]/.test(value) || !/^https:\/\//i.test(value)) return false;
  try {
    const url = new URL(value);
    if (url.username || url.password) return false;
    return !github || (url.hostname === 'github.com' && !url.port);
  } catch {
    return false;
  }
}

module.exports = new Schema({
  title: { type: String, required: true, maxlength: 100 },
  category: { type: String, required: true, maxlength: 60 },
  description: { type: String, required: true, maxlength: 500 },
  details: { type: String, default: '', maxlength: 5000 },
  tech: {
    type: [{ type: String, required: true, maxlength: 40 }],
    validate: value => value.length >= 1 && value.length <= 12,
  },
  githubUrl: { type: String, default: '', validate: value => isProjectLink(value, true) },
  liveUrl: { type: String, default: '', validate: value => isProjectLink(value) },
  visual: { type: String, enum: visuals, default: 'code' },
  createdAt: { type: Date, default: Date.now, immutable: true },
}, { versionKey: false });
