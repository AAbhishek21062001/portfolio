const { Router } = require('express');
const { Project } = require('../config/db');
const { requireOwner } = require('../middleware/authMiddleware');
const { validId, text, validate, InputError } = require('./validation');

async function projectRecord(input) {
  if (!Array.isArray(input?.tech) || input.tech.length > 12 || input.tech.some(item => typeof item !== 'string')) {
    throw new InputError('Add 1 to 12 technologies.');
  }
  return validate(new Project({
    title: text(input, 'title'),
    category: text(input, 'category'),
    description: text(input, 'description'),
    details: text(input, 'details', true),
    tech: input.tech.map(item => item.trim()),
    githubUrl: text(input, 'githubUrl', true),
    liveUrl: text(input, 'liveUrl', true),
    visual: text(input, 'visual', true) || 'code',
  }));
}

function projectRoutes() {
  const router = Router();
  router.param('id', validId);
  router.get('/', async (req, res) => {
    res.json({ projects: await req.app.locals.db.projects.all() });
  });

  router.use(requireOwner);
  router.post('/', async (req, res) => {
    const record = await projectRecord(req.body);
    const project = await req.app.locals.db.projects.insert(record);
    res.status(201).json({ project });
  });
  router.put('/:id', async (req, res) => {
    const { _id, createdAt, ...updates } = await projectRecord(req.body);
    const project = await req.app.locals.db.projects.patch(req.params.id, updates);
    if (!project) return res.status(404).json({ error: 'Project not found.' });
    res.json({ project });
  });
  router.delete('/:id', async (req, res) => {
    const deleted = await req.app.locals.db.projects.remove(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Project not found.' });
    res.sendStatus(204);
  });
  return router;
}

module.exports = { projectRecord, projectRoutes };
