(() => {
  'use strict';
  const $ = (selector) => document.querySelector(selector);
  const header = $('.masthead');
  const menu = $('#menu');
  const nav = $('#navigation');
  const links = [...nav.querySelectorAll('a')];
  const sections = links.map(link => $(link.hash));
  const dialog = $('#case');
  const grid = $('#project-grid');
  const contact = $('#contact-form');
  const status = $('#form-status');
  $('#year').textContent = new Date().getFullYear();

  function setMenu(open) {
    nav.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', String(open));
  }
  menu.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
  document.addEventListener('click', event => {
    if (!event.target.closest('#menu')) setMenu(false);
  });
  document.addEventListener('focusin', event => {
    if (!header.contains(event.target)) setMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('open')) {
      setMenu(false);
      menu.focus();
    }
  });

  let current;
  function activateSection() {
    const position = header.offsetHeight + 70;
    const index = sections.findLastIndex(section => section.getBoundingClientRect().top <= position);
    const active = $('#contact').getBoundingClientRect().top < position ||
      window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2 ? -1 : index;
    if (current === active) return;
    current = active;
    links.forEach((link, i) => {
      if (i === active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }
  window.addEventListener('scroll', activateSection, { passive: true });
  window.addEventListener('resize', activateSection);
  activateSection();

  function node(type, css, text) {
    const item = document.createElement(type);
    if (css) item.className = css;
    if (text) item.textContent = text;
    return item;
  }
  function icon(name) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS(ns, 'use');
    use.setAttribute('href', '#' + name);
    svg.append(use);
    return svg;
  }
  const tags = project => project.tech.map(tag => node('li', '', tag));
  const picture = project => 'assets/' + (['vision','transit','quiz'].includes(project.visual) ? project.visual : 'code') + '.svg';

  function projectCard(project) {
    const card = node('article', 'project');
    const cover = node('div', 'cover');
    const image = new Image(800, 520);
    image.src = picture(project);
    image.alt = '';
    cover.append(image);
    const title = node('h3');
    const button = node('button', '', project.title);
    button.type = 'button';
    button.setAttribute('aria-haspopup','dialog');
    button.append(icon('out'));
    button.addEventListener('click', () => openProject(project));
    title.append(button);
    const stack = node('ul', 'tags');
    stack.setAttribute('aria-label','Technologies');
    stack.append(...tags(project).slice(0, 4));
    card.append(cover, node('p', 'mono', project.category), title, node('p', '', project.description), stack);
    return card;
  }

  function showProjects(projects) {
    if (!projects.length) {
      grid.replaceChildren(node('p','empty','No projects published yet.'));
      return;
    }
    grid.replaceChildren(...projects.map(projectCard));
  }

  function openProject(project) {
    $('#case-image').src = picture(project);
    $('#case-category').textContent = project.category;
    $('#case-title').textContent = project.title;
    $('#case-details').replaceChildren(...(project.details || project.description)
      .split(/\n\s*\n/).map(paragraph => node('p','',paragraph)));
    $('#case-tech').replaceChildren(...tags(project));
    const actions = $('#case-links');
    actions.replaceChildren();
    for (const [href, label] of [[project.githubUrl, 'View source'], [project.liveUrl, 'Open website']]) {
      if (!href) continue;
      let url;
      try { url = new URL(href); } catch { continue; }
      if (url.protocol !== 'https:' || url.username || url.password) continue;
      const link = node('a', 'pill ' + (actions.childElementCount ? 'outline' : 'primary'), label);
      link.href = url.href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.append(icon('out'));
      actions.append(link);
    }
    dialog.showModal();
    dialog.scrollTop = 0;
  }
  $('.dialog-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });

  // Never report successful delivery until the server confirms persistence.
  contact.addEventListener('submit', async event => {
    event.preventDefault();
    const submit = contact.querySelector('button');
    if (submit.disabled) return;
    const values = Object.fromEntries(new FormData(contact));
    status.textContent = 'Sending…';
    status.removeAttribute('data-error');
    submit.disabled = true;
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type':'application/json', 'X-Requested-With':'XMLHttpRequest' },
        body: JSON.stringify(values), signal: AbortSignal.timeout(15000)
      });
      const data = await response.json();
      if (!response.ok || data.ok !== true) {
        status.textContent = data.error || 'Your message could not be saved. Please try again.';
        status.setAttribute('data-error','');
        return;
      }
      contact.reset();
      status.textContent = 'Thanks! Your message is in my inbox.';
    } catch {
      status.textContent = 'Delivery could not be confirmed. Your draft is still here.';
      status.setAttribute('data-error','');
    } finally {
      submit.disabled = false;
    }
  });

  async function loadPortfolio() {
    // The offline catalogue also lets a downloaded copy work without fetch or a web server.
    if (location.protocol !== 'file:' && !location.hostname.endsWith('.github.io')) {
      try {
        const response = await fetch('/api/projects', {signal: AbortSignal.timeout(6500)});
        if (response.ok && response.headers.get('content-type')?.includes('application/json')) {
          const { projects } = await response.json();
          if (Array.isArray(projects)) {
            showProjects(projects);
            $('#static-contact').hidden = true;
            contact.hidden = false;
            $('#owner').hidden = false;
            return;
          }
        }
      } catch { /* The public portfolio remains readable if the API is offline. */ }
    }
    showProjects(window.portfolioCatalog || []);
    if (location.protocol !== 'file:') {
      $('#static-contact p').textContent = 'The contact form is currently offline. My code and project updates are available on GitHub.';
    }
  }
  loadPortfolio();
})();
