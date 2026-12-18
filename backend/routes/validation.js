class InputError extends Error {}

function text(input, key, optional = false) {
  const value = input?.[key];
  if (optional && value == null) return '';
  if (typeof value !== 'string' || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value)) {
    throw new InputError('Invalid ' + key + '.');
  }
  return value.trim();
}

async function validate(document) {
  try {
    await document.validate();
  } catch (err) {
    if (err.name !== 'ValidationError') throw err;
    const key = Object.keys(err.errors)[0].split('.')[0];
    const hints = {
      name: 'Enter your name using 1 to 80 characters.',
      email: 'Enter a valid email address.',
      message: 'Your message must contain 10 to 3,000 characters.',
      githubUrl: 'Use an HTTPS link on github.com.',
      liveUrl: 'Use a valid HTTPS link.',
      tech: 'Add 1 to 12 technologies, up to 40 characters each.',
    };
    throw new InputError(hints[key] || ('Check the project ' + key + '.'));
  }
  return document.toObject();
}

function validId(req, res, next, id) {
  if (!/^[a-f0-9]{24}$/i.test(id)) return res.status(400).json({ error: 'Invalid identifier.' });
  next();
}

module.exports = { validId, text, validate, InputError };
