'use strict';

const byId = id => document.getElementById(id);
const gate = byId('gate');
const dashboard = byId('dashboard');
const logout = byId('logout');
const projects = byId('projects');
const inbox = byId('inbox');
const feedback = byId('feedback');
const editor = byId('editor');
const form = byId('project-form');
const deletion = byId('confirm');
const dateFormat = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
let editing;
let pendingDelete;
let busy = false;

function notify(text, failed = false) {
  feedback.classList.toggle('error', failed);
  feedback.textContent = text;
}

function conceal() {
  for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
  dashboard.hidden = logout.hidden = true;
  projects.replaceChildren();
  inbox.replaceChildren();
}

function handleError(error, target) {
  if (error.status === 401) {
    conceal();
    location.replace('login.html?expired');
  } else if (target) {
    target.textContent = error.message;
  } else {
    notify(error.message, true);
  }
}

// Keep a refresh, mark-read and form submission from overwriting each other.
async function change(action, dialog) {
  if (busy) return;
  busy = true;
  const controls = document.querySelectorAll('button:not(.section-toggle), fieldset');
  const errorBox = dialog?.querySelector('[role="alert"]');
  if (errorBox) errorBox.textContent = '';
  notify('');
  for (const control of controls) control.disabled = true;
  try {
    await action();
  } catch (error) {
    handleError(error, errorBox);
  } finally {
    busy = false;
    for (const control of controls) control.disabled = false;
  }
}

function selectSection(id) {
  for (const button of document.querySelectorAll('.section-toggle')) {
    const selected = button.getAttribute('aria-controls') === id;
    button.setAttribute('aria-pressed', String(selected));
    byId(button.getAttribute('aria-controls')).hidden = !selected;
  }
  if (!feedback.classList.contains('error')) notify('');
}

function askDelete(row, item, isProject) {
  pendingDelete = { row, item, isProject };
  const kind = isProject ? 'project' : 'message';
  byId('confirm-title').textContent = 'Delete ' + kind + '?';
  byId('confirm-copy').textContent = (isProject
    ? 'This will remove “' + item.title + '” from your portfolio.'
    : 'This will permanently delete the message from ' + item.name + '.') + ' You can’t undo this.';
  deletion.querySelector('[type="submit"]').textContent = 'Delete ' + kind;
  deletion.querySelector('[role="alert"]').textContent = '';
  deletion.showModal();
}

function openEditor(project, row) {
  editing = project ? { project, row } : null;
  form.reset();
  form.querySelector('[role="alert"]').textContent = '';
  byId('editor-title').textContent = project ? 'Edit project' : 'New project';
  form.querySelector('[type="submit"]').textContent = project ? 'Save changes' : 'Add project';
  for (const field of form.querySelectorAll('[name]')) {
    field.setCustomValidity('');
    if (project) field.value = field.name === 'tech' ? project.tech.join(', ') : (project[field.name] || '');
  }
  editor.showModal();
  editor.scrollTop = 0;
}

function projectRow(project) {
  const row = byId('project-row').content.firstElementChild.cloneNode(true);
  const visual = ['vision', 'transit', 'quiz'].includes(project.visual) ? project.visual : 'code';
  row.querySelector('.tile').classList.add(visual);
  row.querySelector('use').setAttribute('href', '#' + visual);
  row.querySelector('.category').textContent = project.category;
  row.querySelector('h2').textContent = project.title;
  row.querySelector('.description').textContent = project.description;
  const edit = row.querySelector('.edit');
  edit.setAttribute('aria-label', 'Edit ' + project.title);
  edit.addEventListener('click', () => openEditor(project, row));
  const remove = row.querySelector('.delete');
  remove.setAttribute('aria-label', 'Delete ' + project.title);
  remove.addEventListener('click', () => askDelete(row, project, true));
  return row;
}

function messageRow(message) {
  const row = byId('inbox-row').content.firstElementChild.cloneNode(true);
  row.querySelector('h2').textContent = message.name;
  row.querySelector('time').dateTime = message.createdAt;
  row.querySelector('time').textContent = dateFormat.format(new Date(message.createdAt));
  row.querySelector('.sender').textContent = message.email;
  row.querySelector('.body').textContent = message.message;
  for (const link of row.querySelectorAll('a')) {
    link.href = 'mailto:' + encodeURIComponent(message.email).replace('%40', '@');
  }
  const remove = row.querySelector('.delete');
  remove.setAttribute('aria-label', 'Delete message from ' + message.name);
  remove.addEventListener('click', () => askDelete(row, message, false));
  const mark = row.querySelector('.mark');
  const updateRead = read => {
    message.read = read;
    row.classList.toggle('unread', !read);
    mark.textContent = read ? 'Mark unread' : 'Mark read';
  };
  updateRead(message.read);
  mark.addEventListener('click', async () => {
    await change(async () => {
      const result = await ownerApi('contact/' + encodeURIComponent(message._id), 'PATCH', { read: !message.read });
      updateRead(result.message.read);
      updateCount(inbox);
      notify(message.read ? 'Message marked as read.' : 'Message marked as unread.');
    });
    mark.focus({ preventScroll: true });
  });
  return row;
}

function updateCount(panel) {
  const isProject = panel === projects;
  const total = panel.querySelectorAll('article').length;
  if (isProject) byId('total').textContent = total;
  else {
    const unread = inbox.querySelectorAll('.unread').length;
    byId('unread').textContent = unread + ' unread';
    byId('unread').hidden = !unread;
  }
  if (total) panel.querySelector('.empty')?.remove();
  else {
    const empty = document.createElement('p');
    empty.className = 'empty';
    empty.textContent = isProject
      ? 'No projects yet. Add your first project to show it on the site.'
      : 'No messages yet. Messages sent from the contact form will appear here.';
    panel.replaceChildren(empty);
  }
}

async function refresh() {
  await change(async () => {
    notify('Loading projects and messages…');
    // Both lists must come back successfully before replacing the previous view.
    const [contact, work] = await Promise.all([ownerApi('contact'), ownerApi('projects')]);
    projects.replaceChildren(...work.projects.map(projectRow));
    inbox.replaceChildren(...contact.messages.map(messageRow));
    updateCount(projects);
    updateCount(inbox);
    notify('');
  });
}

function projectData() {
  const data = Object.fromEntries(new FormData(form));
  for (const key of Object.keys(data)) data[key] = data[key].trim();
  for (const name of ['title', 'category', 'description']) {
    if (!data[name]) form.elements[name].setCustomValidity('Please fill in this field.');
  }
  data.tech = [...new Set(data.tech.split(',').map(term => term.trim()).filter(Boolean))];
  if (!data.tech.length || data.tech.length > 12 || data.tech.some(term => term.length > 40)) {
    form.elements.tech.setCustomValidity('Include 1 to 12 technologies, up to 40 characters each.');
  }
  for (const key of ['githubUrl', 'liveUrl']) {
    if (!data[key]) continue;
    let url;
    try { url = new URL(data[key]); } catch { url = null; }
    if (!url || !/^https:\/\//i.test(data[key]) || /[\s\\]/.test(data[key]) || url.username || url.password) {
      form.elements[key].setCustomValidity('Use an HTTPS address without login credentials.');
    } else if (key === 'githubUrl' && (url.hostname !== 'github.com' || url.port)) {
      form.elements[key].setCustomValidity('Use an address on https://github.com/.');
    }
  }
  return data;
}

form.addEventListener('input', event => event.target.setCustomValidity(''));
form.addEventListener('submit', async event => {
  event.preventDefault();
  const data = projectData();
  if (!form.reportValidity()) return;
  await change(async () => {
    const path = editing ? 'projects/' + encodeURIComponent(editing.project._id) : 'projects';
    const { project } = await ownerApi(path, editing ? 'PUT' : 'POST', data);
    const row = projectRow(project);
    if (editing) editing.row.replaceWith(row);
    else projects.prepend(row);
    updateCount(projects);
    selectSection('projects');
    notify(editing ? 'Changes saved.' : 'Project added.');
    editor.close();
    row.querySelector('.edit').focus({ preventScroll: true });
  }, editor);
});

deletion.querySelector('form').addEventListener('submit', async event => {
  event.preventDefault();
  const { row, item, isProject } = pendingDelete;
  await change(async () => {
    await ownerApi((isProject ? 'projects/' : 'contact/') + encodeURIComponent(item._id), 'DELETE');
    const panel = row.parentElement;
    row.remove();
    updateCount(panel);
    notify(isProject ? 'Project deleted.' : 'Message deleted.');
    deletion.close();
    panel.focus({ preventScroll: true });
  }, deletion);
});

for (const button of document.querySelectorAll('.dismiss')) {
  button.addEventListener('click', () => button.closest('dialog').close());
}
for (const dialog of document.querySelectorAll('dialog')) {
  dialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
}
for (const button of document.querySelectorAll('.section-toggle')) {
  button.addEventListener('click', () => selectSection(button.getAttribute('aria-controls')));
}
byId('add').addEventListener('click', () => openEditor());
byId('refresh').addEventListener('click', refresh);
logout.addEventListener('click', () => change(async () => {
  await ownerApi('auth/logout', 'POST', {});
  conceal();
  location.replace('login.html');
}));

window.addEventListener('pagehide', conceal);
window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
ownerApi('auth/me').then(({ user }) => {
  if (!user?.email) throw new Error('The server could not confirm your session.');
  gate.hidden = true;
  dashboard.hidden = logout.hidden = false;
  refresh();
}).catch(error => {
  if (error.status === 401) location.replace('login.html');
  else {
    gate.querySelector('span').textContent = error.message;
    gate.querySelector('.retry').hidden = location.protocol === 'file:';
  }
});
