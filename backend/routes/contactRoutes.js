const { Router } = require('express');
const { rateLimit } = require('express-rate-limit');
const { Message } = require('../config/db');
const { requireOwner } = require('../middleware/authMiddleware');
const { validId, text, validate } = require('./validation');

module.exports = function contactRoutes() {
  const router = Router();
  router.param('id', validId);
  router.post('/', rateLimit({
    windowMs: 15 * 60 * 1000, limit: 6, standardHeaders: 'draft-8', legacyHeaders: false,
    message: { error: 'Too many messages. Please try again in 15 minutes.' },
  }), async (req, res) => {
    const record = await validate(new Message({
      name: text(req.body, 'name'), email: text(req.body, 'email'), message: text(req.body, 'message'),
    }));
    await req.app.locals.db.messages.insert(record);
    res.status(201).json({ ok: true });
  });

  router.use(requireOwner);
  router.get('/', async (req, res) => {
    res.json({ messages: await req.app.locals.db.messages.all() });
  });
  router.patch('/:id', async (req, res) => {
    const read = req.body?.read;
    if (typeof read !== 'boolean') return res.status(400).json({ error: 'Choose read or unread.' });
    const message = await req.app.locals.db.messages.patch(req.params.id, { read });
    if (!message) return res.status(404).json({ error: 'Message not found.' });
    res.json({ message });
  });
  router.delete('/:id', async (req, res) => {
    const deleted = await req.app.locals.db.messages.remove(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Message not found.' });
    res.sendStatus(204);
  });
  return router;
};
