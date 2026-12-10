const STORAGE_KEY = 'portfolio-site-data-v1';

const defaults = [
  { id: 'welcome', name: 'Welcome', title: 'Welcome', body: 'This is your personal portfolio and blog.\n\nUse the pencil button to edit this post, add projects, or write something new.' },
  { id: 'work', name: 'Work', title: 'Selected Work', body: 'Add project descriptions, images, links, and videos here.' },
  { id: 'about', name: 'About', title: 'About Me', body: 'Tell visitors about yourself, your experience, and what you are working on.' }
];

let state = loadState();
let activeId = state.tabs[0]?.id;
let editing = false;

// A typo here previously stopped the whole script from initializing, so none
// of the page's buttons—including the editor toggle—received their handlers.
const tabsEl = document.getElementById('tabs');
const titleEl = document.getElementById('postTitle');
const metaEl = document.getElementById('postMeta');
const contentEl = document.getElementById('postContent');
const viewEl = document.getElementById('viewMode');
const editorEl = document.getElementById('editorMode');
const titleInput = document.getElementById('titleInput');
const bodyInput = document.getElementById('bodyInput');

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.tabs)) return saved;
  } catch (_) {}
  return { tabs: structuredClone(defaults) };
}

function saveState(message = 'Saved locally') {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  document.getElementById('saveStatus').textContent = message;
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[character]));
}

function inlineMarkdown(text) {
  let html = escapeHtml(text);
  html = html.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  return html;
}

function youtubeEmbed(url) {
  const match = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([A-Za-z0-9_-]+)/);
  return match ? `https://www.youtube.com/embed/${match[1]}` : null;
}

function vimeoEmbed(url) {
  const match = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  return match ? `https://player.vimeo.com/video/${match[1]}` : null;
}

function renderMarkdown(markdown) {
  const lines = markdown.split(/\n/);
  let html = '';
  let listOpen = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) { html += listOpen ? '</ul>' : ''; listOpen = false; continue; }

    if (/^video:\s*https?:\/\//i.test(trimmed)) {
      const url = trimmed.replace(/^video:\s*/i, '');
      const embed = youtubeEmbed(url) || vimeoEmbed(url);
      if (embed) html += `<div class="video-wrap"><iframe src="${embed}" allowfullscreen allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"></iframe></div>`;
      else html += `<p><a href="${escapeHtml(url)}" target="_blank" rel="noopener">Watch video</a></p>`;
      continue;
    }

    if (/^image:\s*https?:\/\//i.test(trimmed)) {
      const url = trimmed.replace(/^image:\s*/i, '');
      html += `<img src="${escapeHtml(url)}" alt="" />`;
      continue;
    }

    if (/^- /.test(trimmed)) {
      if (!listOpen) { html += '<ul>'; listOpen = true; }
      html += `<li>${inlineMarkdown(trimmed.slice(2))}</li>`;
      continue;
    }

    if (trimmed.startsWith('# ')) html += `<h1>${inlineMarkdown(trimmed.slice(2))}</h1>`;
    else if (trimmed.startsWith('## ')) html += `<h2>${inlineMarkdown(trimmed.slice(3))}</h2>`;
    else if (trimmed.startsWith('### ')) html += `<h3>${inlineMarkdown(trimmed.slice(4))}</h3>`;
    else html += `<p>${inlineMarkdown(trimmed)}</p>`;
  }
  if (listOpen) html += '</ul>';
  return html;
}

function activeTab() { return state.tabs.find(tab => tab.id === activeId) || state.tabs[0]; }

function renderTabs() {
  tabsEl.innerHTML = '';
  state.tabs.forEach(tab => {
    const item = document.createElement('div');
    item.className = `tab${tab.id === activeId ? ' active' : ''}`;
    item.draggable = true;
    item.dataset.id = tab.id;
    item.innerHTML = `<span class="grip" title="Drag to reorder">⠿</span><span class="tab-name"></span><button class="tab-menu" title="Rename tab">•••</button>`;
    item.querySelector('.tab-name').textContent = tab.name;
    item.addEventListener('click', event => {
      if (event.target.classList.contains('tab-menu')) return;
      activeId = tab.id;
      editing = false;
      render();
      closeMobileMenu();
    });
    item.querySelector('.tab-menu').addEventListener('click', event => {
      event.stopPropagation();
      const name = prompt('Rename tab', tab.name);
      if (name?.trim()) { tab.name = name.trim(); saveState(); renderTabs(); }
    });
    item.addEventListener('dragstart', () => item.classList.add('dragging'));
    item.addEventListener('dragend', () => item.classList.remove('dragging'));
    item.addEventListener('dragover', event => {
      event.preventDefault();
      const dragging = document.querySelector('.tab.dragging');
      if (!dragging || dragging === item) return;
      const rect = item.getBoundingClientRect();
      const after = event.clientY > rect.top + rect.height / 2;
      tabsEl.insertBefore(dragging, after ? item.nextSibling : item);
    });
    item.addEventListener('drop', event => {
      event.preventDefault();
      const order = [...tabsEl.children].map(element => element.dataset.id);
      state.tabs.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
      saveState();
      renderTabs();
    });
    tabsEl.appendChild(item);
  });
}

function render() {
  const tab = activeTab();
  if (!tab) return;
  renderTabs();
  titleEl.textContent = tab.title || tab.name;
  metaEl.textContent = 'Portfolio / ' + tab.name;
  contentEl.innerHTML = renderMarkdown(tab.body || '');
  titleInput.value = tab.title || tab.name;
  bodyInput.value = tab.body || '';
  viewEl.classList.toggle('hidden', editing);
  editorEl.classList.toggle('hidden', !editing);
  document.title = `${tab.title || tab.name} — My Portfolio`;
}

function closeMobileMenu() { document.querySelector('.sidebar').classList.remove('open'); }

document.getElementById('editToggle').addEventListener('click', () => { editing = !editing; render(); });
document.getElementById('addTab').addEventListener('click', () => {
  const name = prompt('Tab name');
  if (!name?.trim()) return;
  const tab = { id: crypto.randomUUID(), name: name.trim(), title: name.trim(), body: '' };
  state.tabs.push(tab);
  activeId = tab.id;
  editing = true;
  saveState();
  render();
});

document.getElementById('deleteTab').addEventListener('click', () => {
  if (state.tabs.length === 1) return toast('Keep at least one tab');
  if (!confirm('Delete this tab?')) return;
  state.tabs = state.tabs.filter(tab => tab.id !== activeId);
  activeId = state.tabs[0].id;
  editing = false;
  saveState();
  render();
});

document.getElementById('saveEdit').addEventListener('click', () => {
  const tab = activeTab();
  tab.title = titleInput.value.trim() || tab.name;
  tab.body = bodyInput.value;
  editing = false;
  saveState();
  render();
  toast('Changes saved');
});

document.getElementById('cancelEdit').addEventListener('click', () => { editing = false; render(); });

document.querySelectorAll('[data-format]').forEach(button => {
  button.addEventListener('click', () => {
    const format = button.dataset.format;
    const start = bodyInput.selectionStart;
    const end = bodyInput.selectionEnd;
    const selected = bodyInput.value.slice(start, end);
    let insertion = '';

    if (format === 'bold') insertion = `**${selected || 'bold text'}**`;
    if (format === 'italic') insertion = `*${selected || 'italic text'}*`;
    if (format === 'heading') insertion = `## ${selected || 'Heading'}`;
    if (format === 'link') insertion = `[${selected || 'link text'}](https://example.com)`;
    if (format === 'image') insertion = `image: ${prompt('Image URL') || 'https://example.com/image.jpg'}`;
    if (format === 'video') insertion = `video: ${prompt('YouTube or Vimeo URL') || 'https://youtube.com/watch?v=VIDEO_ID'}`;
    if (format === 'list') insertion = `- ${selected || 'List item'}`;

    bodyInput.setRangeText(insertion, start, end, 'select');
    bodyInput.focus();
  });
});

document.getElementById('exportButton').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'portfolio-site-data.json';
  link.click();
  URL.revokeObjectURL(url);
  toast('Export downloaded');
});

document.getElementById('importButton').addEventListener('click', () => document.getElementById('fileImport').click());
document.getElementById('fileImport').addEventListener('change', async event => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const imported = JSON.parse(await file.text());
    if (!Array.isArray(imported.tabs) || !imported.tabs.length) throw new Error('Invalid site data');
    state = imported;
    activeId = state.tabs[0].id;
    editing = false;
    saveState();
    render();
    toast('Import complete');
  } catch (_) { toast('Could not import that file'); }
  event.target.value = '';
});

document.getElementById('menuButton').addEventListener('click', () => document.querySelector('.sidebar').classList.toggle('open'));

function toast(message) {
  const element = document.getElementById('toast');
  element.textContent = message;
  element.classList.add('show');
  clearTimeout(element.hideTimer);
  element.hideTimer = setTimeout(() => element.classList.remove('show'), 2200);
}

render();
