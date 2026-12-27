/* ============================================================
   CV Editor — application logic
   - renders the CV from state (seed: data.js)
   - inline editing of every text on the page
   - add / move / delete experiences, education, contacts, bullets
   - autosaves to localStorage
   - export / import JSON, reset, print-to-PDF
   ============================================================ */
(function () {
  'use strict';

  const STORAGE_KEY = 'cv-editor-state-v2';
  const VERSIONS_KEY = 'cv-editor-versions-v1';
  const cvEl = document.getElementById('cv');

  /* ---------- Inline SVG icons (feather style) ---------- */
  const SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">';
  const ICONS = {
    phone: SVG + '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></svg>',
    email: SVG + '<rect x="3" y="5" width="18" height="14" rx="2"/><polyline points="3 7 12 13 21 7"/></svg>',
    globe: SVG + '<circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>',
    github: SVG + '<path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"/><path d="M9 18c-4.51 2-5-2-7-2"/></svg>',
    scholar: SVG + '<path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>',
    linkedin: SVG + '<rect x="2" y="9" width="4" height="12"/><circle cx="4" cy="4" r="2"/><path d="M12 9v12"/><path d="M16 21v-7a3 3 0 0 1 6 0v7"/></svg>'
  };

  /* ---------- State ---------- */
  let state = load();
  let saveTimer = null;
  let versions = loadVersions();

  /* When served over HTTP (via server.py), version files are written to the project's versions/ folder. */
  const SERVER = /^https?:$/.test(location.protocol);
  const API = SERVER ? '' : null;
  let diskVersions = [];

  /* ---------- Visual style (theme) ---------- */
  const THEME_KEY = 'cv-editor-theme';
  let theme = window.__THEME__ || localStorage.getItem(THEME_KEY) || 'classic';

  function applyTheme() {
    cvEl.className = 'theme-' + theme;
    const sel = document.getElementById('theme-select');
    if (sel) sel.value = theme;
  }

  function uid() { return 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && p.header && Array.isArray(p.experience) && Array.isArray(p.education)) return p;
      }
    } catch (e) { /* ignore corrupt storage */ }
    return clone(window.__STATE__ || window.TEMPLATE_DATA || window.SEED_DATA);
  }

  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); flashSaved(); }
      catch (e) { /* storage unavailable */ }
    }, 300);
  }

  function flashSaved() {
    flashMessage('All changes saved');
  }

  function flashMessage(text) {
    const el = document.getElementById('save-status');
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(flashMessage._t);
    flashMessage._t = setTimeout(() => el.classList.remove('show'), 2500);
  }

  /* ---------- Modal dialogs (replace native prompt / confirm) ---------- */
  const modalOverlay = document.getElementById('modal-overlay');
  const modalTitle = document.getElementById('modal-title');
  const modalMessage = document.getElementById('modal-message');
  const modalInput = document.getElementById('modal-input');
  const modalLabel2 = document.getElementById('modal-label2');
  const modalInput2 = document.getElementById('modal-input2');
  const modalOk = document.getElementById('modal-ok');
  const modalCancel = document.getElementById('modal-cancel');
  let modalCallback = null;

  function openModal(title, message, withInput, initial, cb) {
    modalTitle.textContent = title;
    modalMessage.textContent = message || '';
    modalMessage.hidden = !message;
    modalInput.hidden = !withInput;
    modalInput.value = withInput ? (initial || '') : '';
    modalLabel2.hidden = true;
    modalInput2.hidden = true;
    modalInput2.value = '';
    modalCancel.hidden = false;
    modalCallback = cb;
    modalOverlay.hidden = false;
    if (withInput) { modalInput.focus(); modalInput.select(); }
    else { modalOk.focus(); }
  }

  function closeModal(value) {
    modalOverlay.hidden = true;
    const cb = modalCallback;
    modalCallback = null;
    if (cb) cb(value);
  }

  function askPrompt(title, message, initial, cb) { openModal(title, message, true, initial, cb); }
  function askConfirm(title, message, cb) { openModal(title, message, false, '', cb); }
  function askFields(title, message, initial1, initial2, cb) {
    openModal(title, message, true, initial1, cb);
    modalLabel2.hidden = false;
    modalInput2.hidden = false;
    modalInput2.value = initial2 || '';
  }
  function showInfo(title, message) {
    modalTitle.textContent = title;
    modalMessage.textContent = message || '';
    modalMessage.hidden = !message;
    modalInput.hidden = true;
    modalInput.value = '';
    modalInput2.hidden = true;
    modalCancel.hidden = true;
    modalCallback = function () {};
    modalOverlay.hidden = false;
    modalOk.focus();
  }

  function modalValue() {
    if (modalInput.hidden) return true;
    if (modalInput2.hidden) return modalInput.value.trim();
    return { name: modalInput.value.trim(), cvName: modalInput2.value.trim() };
  }
  modalOk.addEventListener('click', () => closeModal(modalValue()));
  modalCancel.addEventListener('click', () => closeModal(null));
  modalInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      if (!modalInput2.hidden) { modalInput2.focus(); modalInput2.select(); }
      else closeModal(modalInput.value.trim());
    }
    else if (e.key === 'Escape') closeModal(null);
  });
  modalInput2.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') closeModal(modalValue());
    else if (e.key === 'Escape') closeModal(null);
  });
  modalOverlay.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(null); });
  modalOverlay.addEventListener('click', (e) => { if (e.target === modalOverlay) closeModal(null); });

  /* ---------- Generic path access ("header.name", "contact.c1.label", "languages.0") ---------- */
  function resolvePath(root, path) {
    const parts = path.split('.');
    let cur = root;
    for (let i = 0; i < parts.length - 1; i++) {
      const p = parts[i];
      if (Array.isArray(cur)) {
        const n = Number(p);
        cur = isNaN(n) ? cur.find(x => x && x.id === p) : cur[n];
      } else if (cur && typeof cur === 'object' && p in cur) {
        cur = cur[p];
      } else {
        return null;
      }
      if (cur == null) return null;
    }
    const key = parts[parts.length - 1];
    if (cur && typeof cur === 'object' && key in cur) return { obj: cur, key };
    return null;
  }

  /* ---------- Templates ---------- */
  function section(title, inner) {
    return '<section class="sec">'
      + '<div class="sec-head"><h2 class="sec-title">' + esc(title) + '</h2></div>'
      + inner
      + '</section>';
  }

  function contactHtml() {
    return '<ul class="contact-list">' + state.contact.map(c => {
      const label = c.href
        ? '<a class="ct-label" href="' + esc(c.href) + '" target="_blank" rel="noopener" title="' + esc(c.href) + '">' + esc(c.label) + '</a>'
        : '<span class="ct-label" contenteditable="true" data-path="contact.' + c.id + '.label">' + esc(c.label) + '</span>';
      return '<li class="contact-item" data-id="' + c.id + '">'
        + '<span class="contact-actions no-print">'
        + '<button type="button" data-act="contact-link" title="Set link URL">\uD83D\uDD17</button>'
        + '<button type="button" data-act="contact-edit" title="Edit text">\u270E</button>'
        + '<button type="button" data-act="contact-del" title="Remove">\u2715</button>'
        + '</span>'
        + '<span class="ct-icon">' + (ICONS[c.icon] || ICONS.globe) + '</span>'
        + label
        + '</li>';
    }).join('') + '</ul>';
  }

  function educationHtml() {
    return state.education.map(e => {
      return '<article class="entry edu-entry" data-kind="education" data-id="' + e.id + '">'
        + entryControls()
        + '<h3 class="edu-degree" contenteditable="true" data-field="degree">' + esc(e.degree) + '</h3>'
        + '<div class="edu-school" contenteditable="true" data-field="school">' + esc(e.school) + '</div>'
        + '<div class="edu-meta"><span contenteditable="true" data-field="period">' + esc(e.period) + '</span> - <span contenteditable="true" data-field="location">' + esc(e.location) + '</span></div>'
        + '<div class="edu-field" contenteditable="true" data-field="field">' + esc(e.field) + '</div>'
        + '</article>';
    }).join('');
  }

  function languagesHtml() {
    const langs = state.languages.map((l, i) =>
      '<li class="lang-line">'
      + '<span class="lang" contenteditable="true" data-path="languages.' + i + '">' + esc(l) + '</span>'
      + '<button type="button" class="lang-del no-print" data-act="lang-del" data-index="' + i + '" title="Remove language">\u2715</button>'
      + '</li>'
    ).join('');
    return '<ul class="languages">' + langs + '</ul>'
      + '<button type="button" class="mini-add no-print" data-act="lang-add" title="Add language">+ Add language</button>';
  }

  function achievementsHtml() {
    const list = state.achievements || [];
    const lines = list.map((a, i) =>
      '<li class="ach-line">'
      + '<span class="ach-text" contenteditable="true" data-path="achievements.' + i + '">' + esc(a) + '</span>'
      + '<button type="button" class="ach-del no-print" data-act="ach-del" data-index="' + i + '" title="Remove">\u2715</button>'
      + '</li>'
    ).join('');
    return '<ul class="achievements">' + lines + '</ul>'
      + '<button type="button" class="mini-add no-print" data-act="ach-add" title="Add achievement">+ Add achievement</button>';
  }

  function skillsHtml() {
    const list = state.skills || [];
    const lines = list.map((s, i) =>
      '<li class="skill-line">'
      + '<span class="skill-text" contenteditable="true" data-path="skills.' + i + '">' + esc(s) + '</span>'
      + '<button type="button" class="skill-del no-print" data-act="skill-del" data-index="' + i + '" title="Remove">\u2715</button>'
      + '</li>'
    ).join('');
    return '<ul class="skills">' + lines + '</ul>'
      + '<button type="button" class="mini-add no-print" data-act="skill-add" title="Add skill">+ Add skill</button>';
  }

  function strengthsHtml() {
    const list = state.strengths || [];
    const lines = list.map((s, i) =>
      '<li class="adv-line">'
      + '<span class="adv-text" contenteditable="true" data-path="strengths.' + i + '">' + esc(s) + '</span>'
      + '<button type="button" class="adv-del no-print" data-act="str-del" data-index="' + i + '" title="Remove">\u2715</button>'
      + '</li>'
    ).join('');
    return '<ul class="strengths">' + lines + '</ul>'
      + '<button type="button" class="mini-add no-print" data-act="str-add" title="Add advantage">+ Add advantage</button>';
  }

  function experienceHtml() {
    return state.experience.map(e => {
      const hl = e.highlights.map((h, i) =>
        '<li><button type="button" class="hl-del no-print" data-act="hl-del" data-index="' + i + '" title="Remove bullet">\u2715</button>'
        + '<span class="hl-text" contenteditable="true" data-field="highlight" data-index="' + i + '">' + esc(h) + '</span></li>'
      ).join('');
      return '<article class="entry exp-entry" data-kind="experience" data-id="' + e.id + '">'
        + entryControls({ bullet: true, link: true })
        + '<h3 class="entry-role" contenteditable="true" data-field="role">' + esc(e.role) + '</h3>'
        + '<div class="entry-sub">'
        + '<div class="entry-org">' + (e.href
          ? '<a class="company" href="' + esc(e.href) + '" target="_blank" rel="noopener" title="' + esc(e.href) + '">' + esc(e.company) + '</a>'
          : '<span class="company" contenteditable="true" data-field="company">' + esc(e.company) + '</span>')
        + ' - <span class="loc" contenteditable="true" data-field="location">' + esc(e.location) + '</span></div>'
        + '<div class="entry-dates"><span contenteditable="true" data-field="start">' + esc(e.start) + '</span> - <span contenteditable="true" data-field="end">' + esc(e.end) + '</span></div>'
        + '</div>'
        + '<ul class="highlights">' + hl + '</ul>'
        + '</article>';
    }).join('');
  }

  function entryControls(opts) {
    opts = opts || {};
    return '<div class="entry-controls no-print">'
      + '<button type="button" class="drag-handle" title="Drag to reorder">\u2261</button>'
      + '<button type="button" data-act="up" title="Move up">\u2191</button>'
      + '<button type="button" data-act="down" title="Move down">\u2193</button>'
      + '<button type="button" data-act="copy" title="Duplicate this entry">copy</button>'
      + (opts.bullet ? '<button type="button" data-act="add-hl" title="Add bullet">+ bullet</button>' : '')
      + (opts.link ? '<button type="button" data-act="org-link" title="Set company website URL">\uD83D\uDD17</button>' : '')
      + (opts.link ? '<button type="button" data-act="org-edit" title="Edit company name">\u270E</button>' : '')
      + '<button type="button" data-act="del" title="Delete">\u2715</button>'
      + '</div>';
  }

  /* ---------- Render ---------- */
  function render() {
    syncCvFileInput();
    document.title = state.header.name + ' \u2014 ' + state.header.title;
    const metaAuthor = document.getElementById('meta-author');
    const metaDesc = document.getElementById('meta-description');
    if (metaAuthor) metaAuthor.setAttribute('content', state.header.name);
    if (metaDesc) metaDesc.setAttribute('content', (state.summary || '').replace(/\s+/g, ' ').trim().slice(0, 160));
    cvEl.innerHTML =
      '<div class="cv-page">'
      + '<header class="cv-header">'
      + '<h1 class="cv-name" contenteditable="true" data-path="header.name">' + esc(state.header.name) + '</h1>'
      + '<div class="cv-subtitle" contenteditable="true" data-path="header.title">' + esc(state.header.title) + '</div>'
      + '</header>'
      + '<div class="cv-columns">'
      + '<aside class="col-left">'
      + (state.photo ? '<img class="cv-photo" src="' + esc(state.photo) + '" alt="Photo">' : '')
      + section('Contact', contactHtml())
      + section('Education', educationHtml())
      + section('Skills', skillsHtml())
      + section('Languages', languagesHtml())
      + section('Achievements', achievementsHtml())
      + '</aside>'
      + '<div class="col-divider"></div>'
      + '<div class="col-right">'
      + section('Summary', '<div class="summary" contenteditable="true" data-path="summary">' + esc(state.summary) + '</div>')
      + (Array.isArray(state.strengths) && state.strengths.length ? section('What I Bring', strengthsHtml()) : '')
      + section('Professional Experience', '<div class="exp-list">' + experienceHtml() + '</div>')
      + '</div>'
      + '</div>'
      + '</div>';
    bindEditable();
    refreshPhotoSelect();
  }

  /* ---------- Inline text editing ---------- */
  function bindEditable() {
    cvEl.querySelectorAll('[contenteditable]').forEach(el => {
      el.addEventListener('input', () => {
        const path = el.dataset.path;
        if (path) {
          const r = resolvePath(state, path);
          if (r) { r.obj[r.key] = el.innerText; save(); }
          return;
        }
        const field = el.dataset.field;
        const entryEl = el.closest('.entry');
        if (!entryEl) return;
        const list = entryEl.dataset.kind === 'experience' ? state.experience : state.education;
        const entry = list.find(x => x.id === entryEl.dataset.id);
        if (!entry) return;
        if (field === 'highlight') entry.highlights[Number(el.dataset.index)] = el.innerText;
        else entry[field] = el.innerText;
        save();
      });
    });
  }

  /* ---------- Structural actions (buttons) ---------- */
  cvEl.addEventListener('click', onAction);

  function onAction(e) {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const act = btn.dataset.act;

    // Entry-level actions (experience / education)
    const entryEl = btn.closest('.entry');
    if (entryEl) {
      const list = entryEl.dataset.kind === 'experience' ? state.experience : state.education;
      const idx = list.findIndex(x => x.id === entryEl.dataset.id);
      if (idx === -1) return;
      if (act === 'up' && idx > 0) {
        list.splice(idx - 1, 0, list.splice(idx, 1)[0]);
        render(); save();
      } else if (act === 'down' && idx < list.length - 1) {
        list.splice(idx + 1, 0, list.splice(idx, 1)[0]);
        render(); save();
      } else if (act === 'del') {
        askConfirm('Delete entry', 'Delete "' + list[idx].role + '"?', (ok) => {
          if (!ok) return;
          list.splice(idx, 1);
          render(); save();
        });
      } else if (act === 'copy') {
        const copy = clone(list[idx]);
        copy.id = uid();
        list.splice(idx + 1, 0, copy);
        render(); save(); focusEntry(copy.id);
      } else if (act === 'org-link') {
        askPrompt('Company website', 'URL for "' + list[idx].company + '" (leave empty to remove the link):', list[idx].href || 'https://', (val) => {
          if (val === null) return;
          list[idx].href = val;
          render(); save();
        });
      } else if (act === 'org-edit') {
        const el = entryEl.querySelector('.company');
        if (!el) return;
        if (el.tagName === 'A') editLinkLabel(el, () => list[idx].company, v => { list[idx].company = v; });
        else { el.focus(); selectContents(el); }
      } else if (act === 'add-hl') {
        list[idx].highlights.push('Describe a key achievement\u2026');
        render(); save(); focusEntry(list[idx].id);
      } else if (act === 'hl-del') {
        list[idx].highlights.splice(Number(btn.dataset.index), 1);
        render(); save();
      }
      return;
    }

    // Contact actions
    const cEl = btn.closest('.contact-item');
    if (cEl) {
      const c = state.contact.find(x => x.id === cEl.dataset.id);
      if (!c) return;
      if (act === 'contact-del') {
        askConfirm('Remove contact', 'Remove "' + c.label + '"?', (ok) => {
          if (!ok) return;
          state.contact = state.contact.filter(x => x.id !== c.id);
          render(); save();
        });
      } else if (act === 'contact-link') {
        askPrompt('Contact link', 'URL for "' + c.label + '" (leave empty to remove the link):', c.href || 'https://', (val) => {
          if (val === null) return;
          c.href = val;
          render(); save();
        });
      } else if (act === 'contact-edit') {
        const labelEl = cEl.querySelector('.ct-label');
        if (!labelEl) return;
        if (labelEl.tagName === 'A') editLinkLabel(labelEl, () => c.label, v => { c.label = v; });
        else { labelEl.focus(); selectContents(labelEl); }
      }
      return;
    }

    // Language actions
    if (act === 'lang-add') {
      state.languages.push('New language');
      render(); save(); return;
    }
    if (act === 'lang-del') {
      state.languages.splice(Number(btn.dataset.index), 1);
      render(); save(); return;
    }

    // Achievement actions
    if (act === 'ach-add') {
      if (!Array.isArray(state.achievements)) state.achievements = [];
      state.achievements.push('New achievement');
      render(); save(); return;
    }
    if (act === 'ach-del') {
      if (!Array.isArray(state.achievements)) state.achievements = [];
      state.achievements.splice(Number(btn.dataset.index), 1);
      render(); save(); return;
    }

    // Skill actions
    if (act === 'skill-add') {
      if (!Array.isArray(state.skills)) state.skills = [];
      state.skills.push('New skill');
      render(); save(); return;
    }
    if (act === 'skill-del') {
      if (!Array.isArray(state.skills)) state.skills = [];
      state.skills.splice(Number(btn.dataset.index), 1);
      render(); save(); return;
    }

    // Strength (advantage) actions
    if (act === 'str-add') {
      if (!Array.isArray(state.strengths)) state.strengths = [];
      state.strengths.push('New advantage');
      render(); save(); return;
    }
    if (act === 'str-del') {
      if (!Array.isArray(state.strengths)) state.strengths = [];
      state.strengths.splice(Number(btn.dataset.index), 1);
      render(); save(); return;
    }
  }

  function selectContents(el) {
    const range = document.createRange();
    range.selectNodeContents(el);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  }

  /* Swaps a link with an editable span (used by the pencil buttons). */
  function editLinkLabel(anchor, getValue, setValue) {
    const span = document.createElement('span');
    span.className = anchor.className;
    span.contentEditable = 'true';
    span.textContent = getValue();
    anchor.replaceWith(span);
    span.focus();
    selectContents(span);
    const commit = () => { setValue(span.innerText); save(); render(); };
    span.addEventListener('blur', commit, { once: true });
    span.addEventListener('keydown', (e2) => {
      if (e2.key === 'Enter') { e2.preventDefault(); span.blur(); }
      else if (e2.key === 'Escape') { span.textContent = getValue(); span.blur(); }
    });
  }

  function focusEntry(id) {
    const el = cvEl.querySelector('.entry[data-id="' + id + '"] [data-field="role"], .entry[data-id="' + id + '"] [data-field="degree"]');
    if (!el) return;
    el.focus();
    selectContents(el);
  }

  /* ---------- Drag & drop reordering (pointer-based, works in all browsers) ---------- */
  let dragState = null;

  document.addEventListener('pointerdown', (e) => {
    const handle = e.target.closest('.drag-handle');
    if (!handle) return;
    const entryEl = handle.closest('.entry');
    if (!entryEl) return;
    e.preventDefault();
    dragState = { kind: entryEl.dataset.kind, entryEl: entryEl, moved: false };
    entryEl.classList.add('dragging');
    document.body.classList.add('is-dragging');
  });

  document.addEventListener('pointermove', (e) => {
    if (!dragState) return;
    e.preventDefault();
    dragState.moved = true;
    const siblings = Array.from(cvEl.querySelectorAll('.entry[data-kind="' + dragState.kind + '"]'));
    const target = siblings.find(el => {
      if (el === dragState.entryEl) return false;
      const r = el.getBoundingClientRect();
      return e.clientY >= r.top && e.clientY <= r.bottom;
    });
    if (!target) return;
    const r = target.getBoundingClientRect();
    if (e.clientY < r.top + r.height / 2) target.parentNode.insertBefore(dragState.entryEl, target);
    else target.parentNode.insertBefore(dragState.entryEl, target.nextSibling);
  });

  function finishDrag() {
    if (!dragState) return;
    const kind = dragState.kind;
    const moved = dragState.moved;
    dragState.entryEl.classList.remove('dragging');
    document.body.classList.remove('is-dragging');
    dragState = null;
    if (!moved) return;
    const list = kind === 'experience' ? state.experience : state.education;
    const ids = Array.from(cvEl.querySelectorAll('.entry[data-kind="' + kind + '"]')).map(el => el.dataset.id);
    const reordered = ids.map(id => list.find(x => x.id === id)).filter(Boolean);
    if (reordered.length === list.length) {
      list.splice(0, list.length, ...reordered);
      render(); save();
    } else {
      render();
    }
  }

  document.addEventListener('pointerup', finishDrag);
  document.addEventListener('pointercancel', finishDrag);

  /* ---------- Saved versions ---------- */
  function loadVersions() {
    try {
      const raw = localStorage.getItem(VERSIONS_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (Array.isArray(p)) return p;
      }
    } catch (e) { /* ignore corrupt storage */ }
    return [];
  }

  function saveVersions() {
    try { localStorage.setItem(VERSIONS_KEY, JSON.stringify(versions)); } catch (e) { /* storage unavailable */ }
  }

  function refreshVersionSelect() {
    const sel = document.getElementById('version-select');
    if (!sel) return;
    let opts = [];
    if (SERVER) {
      opts = diskVersions.slice().sort((a, b) => b.mtime - a.mtime)
        .map(v => '<option value="' + esc(v.name) + '">' + esc(v.name) + '</option>');
    } else {
      opts = versions.slice().sort((a, b) => b.savedAt - a.savedAt)
        .map(v => '<option value="' + v.id + '">' + esc(v.name) + ' \u00b7 ' + new Date(v.savedAt).toLocaleString() + '</option>');
    }
    sel.innerHTML = '<option value="">Load version\u2026</option>' + opts.join('');
  }

  /* ---------- Version files (saved into the project's versions/ folder) ---------- */
  function slugOf(name) {
    return (name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'version';
  }

  function versionFileName(name, d) {
    const pad = n => String(n).padStart(2, '0');
    const stamp = d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '_' + pad(d.getHours()) + pad(d.getMinutes()) + pad(d.getSeconds());
    return 'cv_version_' + slugOf(name) + '_' + stamp + '.json';
  }

  function downloadText(fileName, text) {
    const blob = new Blob([text], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(a.href), 500);
  }

  async function refreshDiskVersions() {
    if (!SERVER) { refreshVersionSelect(); return; }
    try {
      const res = await fetch(API + '/api/versions');
      const j = await res.json();
      diskVersions = (j && Array.isArray(j.versions)) ? j.versions : [];
    } catch (err) {
      diskVersions = [];
    }
    refreshVersionSelect();
  }

  async function writeVersionFile(name, savedAt, data) {
    let fileName = versionFileName(name, new Date(savedAt));
    // Never overwrite: if that exact file already exists, add -2, -3, ...
    const taken = new Set((SERVER ? diskVersions : []).map(v => v.name));
    if (taken.has(fileName)) {
      const base = fileName.replace(/\.json$/, '');
      let n = 2;
      while (taken.has(base + '-' + n + '.json')) n++;
      fileName = base + '-' + n + '.json';
    }
    if (SERVER) {
      try {
        const res = await fetch(API + '/api/versions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: name, fileName: fileName, data: data })
        });
        if (res.ok) { await refreshDiskVersions(); return 'folder'; }
      } catch (err) { /* fall back to download */ }
    }
    downloadText(fileName, JSON.stringify(data, null, 2));
    return 'download';
  }

  /* ---------- Toolbar ---------- */
  document.getElementById('btn-add-experience').addEventListener('click', () => {
    const entry = {
      id: uid(),
      role: 'New role',
      company: 'Company',
      href: '',
      location: 'City, Country',
      start: 'Jan 2025',
      end: 'Present',
      highlights: ['Describe a key achievement\u2026']
    };
    state.experience.push(entry);
    render(); save(); focusEntry(entry.id);
  });

  document.getElementById('btn-add-education').addEventListener('click', () => {
    const entry = {
      id: uid(),
      degree: 'Degree',
      school: 'University',
      period: 'Sep 2020 - Jun 2022',
      location: 'City, Country',
      field: 'Field of study'
    };
    state.education.push(entry);
    render(); save(); focusEntry(entry.id);
  });

  document.getElementById('btn-add-contact').addEventListener('click', () => {
    state.contact.push({ id: uid(), icon: 'globe', label: 'New contact', href: '' });
    render(); save();
  });

  function slugName(s) {
    return (s || 'CV').trim().replace(/\s+/g, '_').replace(/[^\w\-_]/g, '') || 'CV';
  }

  function cvFileBase() {
    let name = ((state.cvFileName || '').trim() || (state.header && state.header.name) || 'CV').replace(/\.pdf$/i, '');
    return slugName(name);
  }

  async function downloadPdf() {
    if (!SERVER) {
      window.print();
      return;
    }
    try {
      const res = await fetch(API + '/api/pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: state, theme: theme })
      });
      if (!res.ok) {
        if (res.status === 501) {
          showInfo('PDF export', 'Direct PDF download needs Google Chrome. Opening the print dialog instead.');
          window.print();
          return;
        }
        throw new Error('pdf failed');
      }
      const blob = await res.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = cvFileBase() + '_CV.pdf';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(a.href), 500);
      flashMessage('PDF downloaded');
    } catch (err) {
      showInfo('PDF export failed', 'Could not generate the PDF directly. Opening the print dialog instead.');
      window.print();
    }
  }

  document.getElementById('btn-print').addEventListener('click', downloadPdf);

  /* Custom CV file name (used for PDF downloads, stored with versions) */
  const cvfileInput = document.getElementById('cvfile-input');
  function syncCvFileInput() {
    if (document.activeElement !== cvfileInput) cvfileInput.value = state.cvFileName || '';
  }
  cvfileInput.addEventListener('input', () => {
    state.cvFileName = cvfileInput.value.trim();
    save();
  });

  document.getElementById('theme-select').addEventListener('change', (e) => {
    theme = e.target.value;
    try { localStorage.setItem(THEME_KEY, theme); } catch (err) { /* ignore */ }
    applyTheme();
  });

  /* Photo */
  let photoImages = [];

  async function refreshPhotoImages() {
    if (!SERVER) return;
    try {
      const res = await fetch(API + '/api/images');
      const j = await res.json();
      photoImages = (j && Array.isArray(j.images)) ? j.images : [];
    } catch (err) { photoImages = []; }
    refreshPhotoSelect();
  }

  function refreshPhotoSelect() {
    const sel = document.getElementById('photo-select');
    if (!sel) return;
    const current = state.photo || '';
    let opts = '<option value="">No photo</option>';
    if (current && !photoImages.includes(current.replace(/^images\//, ''))) {
      opts += '<option value="' + esc(current) + '" selected>' + esc(current) + '</option>';
    }
    photoImages.forEach(name => {
      const value = 'images/' + name;
      opts += '<option value="' + esc(value) + '"' + (value === current ? ' selected' : '') + '>' + esc(name) + '</option>';
    });
    sel.innerHTML = opts;
  }

  document.getElementById('photo-select').addEventListener('change', (e) => {
    state.photo = e.target.value;
    save();
    render();
  });

  /* Translation */
  const LANG_NAMES = { 'zh-CN': 'chinese', it: 'italian', es: 'spanish', fr: 'french' };

  document.getElementById('lang-select').addEventListener('change', (e) => {
    const sel = e.target;
    const code = sel.value;
    if (!code) return;
    const label = sel.options[sel.selectedIndex].text;
    askConfirm('Translate CV',
      'Generate the CV in ' + label + '? The current CV will be replaced by the translated version and also saved as a JSON version.',
      async (ok) => {
        if (!ok) { sel.value = ''; return; }
        await translateCv(code, LANG_NAMES[code] || code);
        sel.value = '';
      });
  });

  async function translateCv(code, langName) {
    if (!SERVER) {
      showInfo('Translation unavailable', 'Translation needs the local server running (run.command / python3 server.py).');
      return;
    }
    try {
      const res = await fetch(API + '/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: state, lang: code })
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.translated) throw new Error(j.error || 'translation failed');
      state = j.translated;
      save();
      render();
      const savedAt = Date.now();
      const dest = await writeVersionFile(langName, savedAt, state);
      const where = dest === 'folder' ? 'the versions/ folder' : 'your Downloads folder';
      flashMessage('Translated to ' + langName + ' — version saved in ' + where);
    } catch (err) {
      showInfo('Translation failed', 'Could not translate the CV. Check your internet connection and try again.');
    }
  }

  /* Versions */
  async function saveVersion(name, cvFileName) {
    const savedAt = Date.now();
    state.cvFileName = (cvFileName || '').trim();
    save();
    if (!SERVER) {
      versions.push({ id: uid(), name: name, savedAt: savedAt, data: clone(state) });
      saveVersions();
      refreshVersionSelect();
    }
    const dest = await writeVersionFile(name, savedAt, state);
    const where = dest === 'folder' ? 'the versions/ folder' : 'your Downloads folder';
    flashMessage('Version saved to ' + where);
  }

  document.getElementById('btn-save-version').addEventListener('click', () => {
    const def = (state.cvFileName || '').trim() || 'Version ' + (versions.length + 1);
    askFields('Save version',
      'Version name \u2014 a new file is always created. The CV file name is used for PDF downloads.',
      def, state.cvFileName || '', (val) => {
        if (!val) return;
        const name = (val.name || '').trim() || def;
        saveVersion(name, val.cvName || '');
      });
  });

  const versionSelect = document.getElementById('version-select');
  versionSelect.addEventListener('change', async () => {
    const val = versionSelect.value;
    if (!val) return;
    if (SERVER) {
      let data = null;
      try {
        const res = await fetch(API + '/api/versions/' + encodeURIComponent(val));
        const j = await res.json();
        if (!j || !j.data) throw new Error('bad');
        data = j.data;
      } catch (err) {
        showInfo('Load failed', 'Could not load "' + val + '" from the versions folder.');
        refreshVersionSelect();
        return;
      }
      askConfirm('Load version', 'Load "' + val + '"? Your current CV will be replaced by that version.', (ok) => {
        if (!ok) { return; }
        state = clone(data);
        save();
        render();
        refreshVersionSelect();
      });
      return;
    }
    const v = versions.find(x => x.id === val);
    if (!v) { refreshVersionSelect(); return; }
    askConfirm('Load version', 'Load "' + v.name + '"? Your current CV will be replaced by that version.', (ok) => {
      if (!ok) { return; }
      state = clone(v.data);
      save();
      render();
      refreshVersionSelect();
    });
  });

  document.getElementById('btn-export').addEventListener('click', () => {
    const d = new Date();
    const stamp = d.getFullYear()
      + String(d.getMonth() + 1).padStart(2, '0')
      + String(d.getDate()).padStart(2, '0');
    downloadText('cv_data_' + stamp + '.json', JSON.stringify(state, null, 2));
  });

  const importInput = document.getElementById('import-file');
  document.getElementById('btn-import').addEventListener('click', () => importInput.click());
  importInput.addEventListener('change', () => {
    const file = importInput.files && importInput.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const p = JSON.parse(String(reader.result));
        if (!p || !p.header || !Array.isArray(p.experience) || !Array.isArray(p.education)) throw new Error('bad');
        state = p;
        render(); save();
        showInfo('Loaded', 'CV data loaded successfully.');
      } catch (err) {
        showInfo('Load failed', 'The file is not a valid CV data file.');
      }
    };
    reader.readAsText(file);
    importInput.value = '';
  });

  document.getElementById('btn-reset').addEventListener('click', () => {
    askConfirm('Reset CV', 'Reset the CV to a blank template? All your edits in this browser will be lost.', (ok) => {
      if (!ok) return;
      try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* ignore */ }
      state = clone(window.TEMPLATE_DATA || window.SEED_DATA);
      render();
      flashSaved();
    });
  });

  /* ---------- Go ---------- */
  applyTheme();
  refreshPhotoImages();
  refreshDiskVersions();
  render();
})();
