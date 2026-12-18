const mongoose = require('mongoose');
const fs = require('node:fs');
const path = require('node:path');
const Project = mongoose.model('Project', require('../models/Project'));
const Message = mongoose.model('Message', require('../models/Message'));
const User = mongoose.model('User', require('../models/User'));

async function mongoStore(uri) {
  const connection = await mongoose.createConnection(uri, {
    serverSelectionTimeoutMS: 7000, bufferCommands: false,
  }).asPromise();

  function collection(Model) {
    const table = connection.model(Model.modelName, Model.schema);
    return {
      all: () => table.find().sort({ createdAt: -1, _id: -1 }).lean(),
      get: id => table.findById(id).lean(),
      insert: record => table.create(record),
      insertOnce: record => table.updateOne({ _id: record._id }, { $setOnInsert: record }, { upsert: true }),
      patch: (id, fields, match = {}) => table.findOneAndUpdate(
        { _id: id, ...match }, { $set: fields }, { returnDocument: 'after', runValidators: true },
      ).lean(),
      remove: id => table.findByIdAndDelete(id).lean(),
    };
  }
  return {
    users: collection(User), messages: collection(Message), projects: collection(Project),
    close: () => connection.close(),
  };
}

// The preview store implements the same operations, with no cloud database required.
// It is only available on loopback in development. All inputs use the same schemas.
function previewStore(file) {
  const { DatabaseSync } = require('node:sqlite');
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(file);
  db.exec('CREATE TABLE IF NOT EXISTS records (kind TEXT, id TEXT, data TEXT, PRIMARY KEY(kind, id))');

  function collection(kind) {
    const get = id => {
      const row = db.prepare('SELECT data FROM records WHERE kind=? AND id=?').get(kind, id);
      return row ? JSON.parse(row.data) : null;
    };
    return {
      get,
      all: () => db.prepare(
        "SELECT data FROM records WHERE kind=? ORDER BY json_extract(data, '$.createdAt') DESC, id DESC",
      ).all(kind).map(row => JSON.parse(row.data)),
      insert(record) {
        db.prepare('INSERT INTO records VALUES (?, ?, ?)').run(kind, String(record._id), JSON.stringify(record));
        return record;
      },
      insertOnce(record) {
        db.prepare('INSERT OR IGNORE INTO records VALUES (?, ?, ?)').run(kind, String(record._id), JSON.stringify(record));
      },
      patch(id, fields, match = {}) {
        const current = get(id);
        if (!current || Object.entries(match).some(([key, value]) => current[key] !== value)) return null;
        const updated = { ...current, ...fields };
        db.prepare('UPDATE records SET data=? WHERE kind=? AND id=?').run(JSON.stringify(updated), kind, id);
        return updated;
      },
      remove(id) {
        return db.prepare('DELETE FROM records WHERE kind=? AND id=?').run(kind, id).changes > 0;
      },
    };
  }
  return {
    users: collection('users'), projects: collection('projects'), messages: collection('messages'),
    close: () => db.close(),
  };
}

async function connect(config) {
  if (config.local) return previewStore(config.dbFile);
  return mongoStore(config.uri);
}

module.exports = { connect, Project, Message, User };
