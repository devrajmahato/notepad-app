(() => {
  'use strict';

  const STORAGE_KEY = 'calm_notepad_notes_v1';
  const PREFS_KEY = 'calm_notepad_prefs_v1';

  const DEFAULT_PREFS = {
    theme: 'light',
    font: 'sans',
    fontSize: 16,
    sidebarCollapsed: false,
    activeNoteId: null,
  };

  function seedNotes() {
    const now = Date.now();
    return [
      {
        id: generateId(),
        title: 'Welcome to Notepad',
        category: 'personal',
        pinned: true,
        content:
          'A calm, fast space for your thoughts, drafts, and daily lists. Everything saves **automatically** in your browser.\n\n' +
          '## Quick features\n' +
          '- Multiple notes with **Pin**, **Search** (`Ctrl/Cmd + K`), and categories\n' +
          '- Switch between **Write** and **Preview** (`Ctrl/Cmd + E`) for clean Markdown\n' +
          '- Customize font style (**Sans / Serif / Mono**) and text size from **Aa**\n' +
          '- Export any note as `.txt` or `.md`, print it, or download a full JSON backup\n\n' +
          '> Tip: Try clicking the **Preview** tab above to see this note formatted cleanly.',
        createdAt: now - 3600_000,
        updatedAt: now - 60_000,
      },
      {
        id: generateId(),
        title: 'Daily Checklist',
        category: 'work',
        pinned: false,
        content:
          'Focus on the three most important things today:\n\n' +
          '- [x] Set up Notepad workspace\n' +
          '- [ ] Outline key goals for the week\n' +
          '- [ ] Review pending messages before 5 PM\n' +
          '- [ ] Take a short walk away from the screen\n',
        createdAt: now - 7200_000,
        updatedAt: now - 1800_000,
      },
      {
        id: generateId(),
        title: 'Project Ideas',
        category: 'ideas',
        pinned: false,
        content:
          '## Weekend builds\n' +
          '- Simple expense tracker with monthly CSV export\n' +
          '- Reading list tracker with quick ratings\n' +
          '- Pomodoro focus timer with ambient sounds\n',
        createdAt: now - 86400_000,
        updatedAt: now - 43200_000,
      },
    ];
  }

  function generateId() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return 'note-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
  }

  // State
  let prefs = loadPrefs();
  let notes = loadNotes();
  let activeFilter = 'all';
  let searchQuery = '';
  let viewMode = 'write';
  let saveTimer = null;
  let toastTimer = null;
  let lastDeleted = null;

  if (!prefs.activeNoteId || !notes.some((n) => n.id === prefs.activeNoteId)) {
    prefs.activeNoteId = notes[0]?.id ?? null;
  }

  // DOM Elements
  const el = {
    appShell: document.getElementById('appShell'),
    sidebarBackdrop: document.getElementById('sidebarBackdrop'),
    newNoteBtn: document.getElementById('newNoteBtn'),
    emptyNewNoteBtn: document.getElementById('emptyNewNoteBtn'),
    searchInput: document.getElementById('searchInput'),
    filterBar: document.getElementById('filterBar'),
    notesList: document.getElementById('notesList'),
    importBtn: document.getElementById('importBtn'),
    exportAllBtn: document.getElementById('exportAllBtn'),
    importFileInput: document.getElementById('importFileInput'),
    installAppBtn: document.getElementById('installAppBtn'),
    themeColorMeta: document.querySelector('meta[name="theme-color"]'),
    toggleSidebarBtn: document.getElementById('toggleSidebarBtn'),
    categorySelect: document.getElementById('categorySelect'),
    writeModeBtn: document.getElementById('writeModeBtn'),
    previewModeBtn: document.getElementById('previewModeBtn'),
    pinBtn: document.getElementById('pinBtn'),
    fontBtn: document.getElementById('fontBtn'),
    fontPopover: document.getElementById('fontPopover'),
    fontFamilyGroup: document.getElementById('fontFamilyGroup'),
    fontDecBtn: document.getElementById('fontDecBtn'),
    fontIncBtn: document.getElementById('fontIncBtn'),
    fontSizeReadout: document.getElementById('fontSizeReadout'),
    copyBtn: document.getElementById('copyBtn'),
    downloadMenuBtn: document.getElementById('downloadMenuBtn'),
    downloadPopover: document.getElementById('downloadPopover'),
    downloadTxtBtn: document.getElementById('downloadTxtBtn'),
    downloadMdBtn: document.getElementById('downloadMdBtn'),
    printNoteBtn: document.getElementById('printNoteBtn'),
    themeBtn: document.getElementById('themeBtn'),
    deleteBtn: document.getElementById('deleteBtn'),
    formatBar: document.getElementById('formatBar'),
    editorScroll: document.getElementById('editorScroll'),
    noteTitle: document.getElementById('noteTitle'),
    noteMeta: document.getElementById('noteMeta'),
    noteContent: document.getElementById('noteContent'),
    notePreview: document.getElementById('notePreview'),
    emptyState: document.getElementById('emptyState'),
    saveDot: document.getElementById('saveDot'),
    saveStatus: document.getElementById('saveStatus'),
    statsReadout: document.getElementById('statsReadout'),
    toast: document.getElementById('toast'),
    toastMsg: document.getElementById('toastMsg'),
    toastUndoBtn: document.getElementById('toastUndoBtn'),
  };

  // Storage helpers
  function loadPrefs() {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      return raw ? { ...DEFAULT_PREFS, ...JSON.parse(raw) } : { ...DEFAULT_PREFS };
    } catch {
      return { ...DEFAULT_PREFS };
    }
  }

  function savePrefs() {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage quota errors
    }
  }

  function loadNotes() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Fallback to seeded notes
    }
    const seeded = seedNotes();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
    } catch {
      // Ignore
    }
    return seeded;
  }

  function persistNotes() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    } catch {
      showToast('Could not save (storage full)');
    }
  }

  function getActiveNote() {
    return notes.find((n) => n.id === prefs.activeNoteId) || null;
  }

  // Formatting & safe Markdown rendering
  function escapeHtml(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function renderInline(raw) {
    let s = escapeHtml(raw);
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    s = s.replace(/~~([^~]+)~~/g, '<del>$1</del>');
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    return s;
  }

  function renderMarkdown(md) {
    if (!md.trim()) {
      return '<p style="color: var(--text-faint)">Nothing to preview yet. Switch to Write to start typing.</p>';
    }

    const lines = md.replace(/\r\n/g, '\n').split('\n');
    const out = [];
    let inList = false;
    let inCode = false;
    let codeBuf = [];

    const closeList = () => {
      if (inList) {
        out.push('</ul>');
        inList = false;
      }
    };

    lines.forEach((line, idx) => {
      if (line.trim().startsWith('```')) {
        closeList();
        if (inCode) {
          out.push(`<pre><code>${escapeHtml(codeBuf.join('\n'))}</code></pre>`);
          codeBuf = [];
          inCode = false;
        } else {
          inCode = true;
        }
        return;
      }

      if (inCode) {
        codeBuf.push(line);
        return;
      }

      if (/^\s*---+\s*$/.test(line)) {
        closeList();
        out.push('<hr />');
        return;
      }

      const heading = line.match(/^(#{1,3})\s+(.*)$/);
      if (heading) {
        closeList();
        const lvl = heading[1].length;
        out.push(`<h${lvl}>${renderInline(heading[2])}</h${lvl}>`);
        return;
      }

      const task = line.match(/^\s*-\s+\[([ xX])\]\s+(.*)$/);
      if (task) {
        if (!inList) {
          out.push('<ul>');
          inList = true;
        }
        const checked = task[1].toLowerCase() === 'x';
        out.push(
          `<li class="task-item${checked ? ' done' : ''}" data-line="${idx}">` +
            `<input type="checkbox" ${checked ? 'checked' : ''} aria-label="Toggle task" />` +
            `<span>${renderInline(task[2])}</span></li>`
        );
        return;
      }

      const bullet = line.match(/^\s*[-*]\s+(.*)$/);
      if (bullet) {
        if (!inList) {
          out.push('<ul>');
          inList = true;
        }
        out.push(`<li>${renderInline(bullet[1])}</li>`);
        return;
      }

      const quote = line.match(/^>\s?(.*)$/);
      if (quote) {
        closeList();
        out.push(`<blockquote>${renderInline(quote[1])}</blockquote>`);
        return;
      }

      if (!line.trim()) {
        closeList();
        return;
      }

      closeList();
      out.push(`<p>${renderInline(line)}</p>`);
    });

    closeList();
    if (inCode) {
      out.push(`<pre><code>${escapeHtml(codeBuf.join('\n'))}</code></pre>`);
    }

    return out.join('\n');
  }

  // Date & stats helpers
  function formatRelativeTime(ts) {
    const diff = Math.max(0, Date.now() - ts);
    const mins = Math.floor(diff / 60_000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d ago`;
    return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }

  function formatFullDate(ts) {
    return new Date(ts).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  }

  function updateStats(text) {
    const trimmed = text.trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    const chars = text.length;
    const mins = Math.max(1, Math.ceil(words / 200));
    el.statsReadout.textContent = `${words} word${words === 1 ? '' : 's'} · ${chars} char${chars === 1 ? '' : 's'} · ${mins} min read`;
  }

  // Rendering
  function getFilteredNotes() {
    const q = searchQuery.trim().toLowerCase();
    return notes
      .filter((note) => {
        if (activeFilter === 'pinned' && !note.pinned) return false;
        if (['personal', 'work', 'ideas'].includes(activeFilter) && note.category !== activeFilter) {
          return false;
        }
        if (q) {
          const hay = `${note.title}\n${note.content}`.toLowerCase();
          return hay.includes(q);
        }
        return true;
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.updatedAt - a.updatedAt;
      });
  }

  function renderNotesList() {
    const filtered = getFilteredNotes();
    el.notesList.innerHTML = '';

    if (filtered.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'list-empty';
      empty.textContent = searchQuery ? 'No matching notes found.' : 'No notes here yet.';
      el.notesList.appendChild(empty);
      return;
    }

    const pinSvg =
      '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor" aria-hidden="true">' +
      '<path d="M16 3H8v2l1 1v5l-2 2v2h4v6l1 1 1-1v-6h4v-2l-2-2V6l1-1V3z"/></svg>';

    const fragment = document.createDocumentFragment();
    filtered.forEach((note) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `note-item${note.id === prefs.activeNoteId ? ' active' : ''}`;
      btn.setAttribute('role', 'listitem');
      btn.dataset.id = note.id;

      const snippet = note.content.replace(/[#>*_`~[\]]/g, '').replace(/\s+/g, ' ').trim();
      btn.innerHTML = `
        <div class="note-item-top">
          <span class="note-item-title">${escapeHtml(note.title.trim() || 'Untitled note')}</span>
          ${note.pinned ? `<span class="note-item-pin" title="Pinned">${pinSvg}</span>` : ''}
        </div>
        <div class="note-item-snippet">${escapeHtml(snippet || 'Empty note')}</div>
        <div class="note-item-meta">
          <span class="cat-dot" data-cat="${escapeHtml(note.category || 'personal')}"></span>
          <span>${escapeHtml(formatRelativeTime(note.updatedAt))}</span>
        </div>
      `;

      fragment.appendChild(btn);
    });
    el.notesList.appendChild(fragment);
  }

  function renderActiveNote() {
    const note = getActiveNote();
    if (!note) {
      el.editorScroll.hidden = true;
      el.formatBar.hidden = true;
      el.emptyState.hidden = false;
      el.pinBtn.disabled = true;
      el.copyBtn.disabled = true;
      el.downloadMenuBtn.disabled = true;
      el.deleteBtn.disabled = true;
      el.categorySelect.disabled = true;
      el.statsReadout.textContent = '0 words · 0 chars';
      return;
    }

    el.editorScroll.hidden = false;
    el.emptyState.hidden = true;
    el.pinBtn.disabled = false;
    el.copyBtn.disabled = false;
    el.downloadMenuBtn.disabled = false;
    el.deleteBtn.disabled = false;
    el.categorySelect.disabled = false;

    el.noteTitle.value = note.title;
    el.noteContent.value = note.content;
    el.categorySelect.value = note.category || 'personal';
    el.pinBtn.setAttribute('aria-pressed', String(!!note.pinned));
    el.pinBtn.title = note.pinned ? 'Unpin note' : 'Pin note';
    el.noteMeta.textContent = `Edited ${formatFullDate(note.updatedAt)}`;

    updateStats(note.content);
    applyViewMode();
  }

  function applyViewMode() {
    const isPreview = viewMode === 'preview';
    el.writeModeBtn.classList.toggle('active', !isPreview);
    el.previewModeBtn.classList.toggle('active', isPreview);
    el.noteContent.hidden = isPreview;
    el.notePreview.hidden = !isPreview;
    el.formatBar.classList.toggle('hidden-bar', isPreview);

    if (isPreview) {
      const note = getActiveNote();
      el.notePreview.innerHTML = note ? renderMarkdown(note.content) : '';
    }
  }

  function toggleTaskLine(lineIdx, checked) {
    const note = getActiveNote();
    if (!note) return;
    const lines = note.content.replace(/\r\n/g, '\n').split('\n');
    if (!lines[lineIdx]) return;
    lines[lineIdx] = lines[lineIdx].replace(/\[([ xX])\]/, checked ? '[x]' : '[ ]');
    note.content = lines.join('\n');
    note.updatedAt = Date.now();
    el.noteContent.value = note.content;
    scheduleSave();
    applyViewMode();
    renderNotesList();
  }

  function applyPrefs() {
    document.documentElement.dataset.theme = prefs.theme;
    if (el.themeColorMeta) {
      el.themeColorMeta.setAttribute('content', prefs.theme === 'dark' ? '#161614' : '#2f5d50');
    }
    if (window.AndroidBridge && typeof window.AndroidBridge.setTheme === 'function') {
      try { window.AndroidBridge.setTheme(prefs.theme === 'dark'); } catch {}
    }
    const fontVar =
      prefs.font === 'serif'
        ? 'var(--font-serif)'
        : prefs.font === 'mono'
        ? 'var(--font-mono)'
        : 'var(--font-sans)';
    document.documentElement.style.setProperty('--editor-font', fontVar);
    document.documentElement.style.setProperty('--editor-size', `${prefs.fontSize}px`);
    el.fontSizeReadout.textContent = `${prefs.fontSize}px`;

    el.fontFamilyGroup.querySelectorAll('button').forEach((b) => {
      b.classList.toggle('active', b.dataset.font === prefs.font);
    });

    el.appShell.classList.toggle('sidebar-collapsed', prefs.sidebarCollapsed);
  }

  // Note Actions
  function selectNote(id) {
    prefs.activeNoteId = id;
    savePrefs();
    renderNotesList();
    renderActiveNote();
  }

  function createNote() {
    const now = Date.now();
    const defaultCategory = ['personal', 'work', 'ideas'].includes(activeFilter)
      ? activeFilter
      : 'personal';

    const note = {
      id: generateId(),
      title: '',
      category: defaultCategory,
      pinned: activeFilter === 'pinned',
      content: '',
      createdAt: now,
      updatedAt: now,
    };
    notes.unshift(note);
    prefs.activeNoteId = note.id;
    viewMode = 'write';
    persistNotes();
    savePrefs();
    renderNotesList();
    renderActiveNote();
    el.noteTitle.focus();
    closeMobileSidebar();
    showToast('New note created');
  }

  function deleteActiveNote() {
    const idx = notes.findIndex((n) => n.id === prefs.activeNoteId);
    if (idx === -1) return;
    const [removed] = notes.splice(idx, 1);
    lastDeleted = { note: removed, index: idx };

    const next = getFilteredNotes()[0] || notes[0] || null;
    prefs.activeNoteId = next ? next.id : null;
    persistNotes();
    savePrefs();
    renderNotesList();
    renderActiveNote();
    showToast('Note deleted', true);
  }

  function undoDelete() {
    if (!lastDeleted) return;
    notes.splice(Math.min(lastDeleted.index, notes.length), 0, lastDeleted.note);
    prefs.activeNoteId = lastDeleted.note.id;
    lastDeleted = null;
    persistNotes();
    savePrefs();
    renderNotesList();
    renderActiveNote();
    hideToast();
  }

  let listRenderTimer = null;
  function scheduleListRender(delay = 150) {
    clearTimeout(listRenderTimer);
    listRenderTimer = setTimeout(() => {
      renderNotesList();
    }, delay);
  }

  function flushSave() {
    if (!saveTimer) return;
    clearTimeout(saveTimer);
    saveTimer = null;
    persistNotes();
    el.saveDot.classList.remove('saving');
    el.saveStatus.textContent = 'Saved locally';
    const note = getActiveNote();
    if (note) el.noteMeta.textContent = `Edited ${formatFullDate(note.updatedAt)}`;
  }

  function scheduleSave() {
    el.saveDot.classList.add('saving');
    el.saveStatus.textContent = 'Saving…';
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      saveTimer = null;
      persistNotes();
      el.saveDot.classList.remove('saving');
      el.saveStatus.textContent = 'Saved locally';
      const note = getActiveNote();
      if (note) el.noteMeta.textContent = `Edited ${formatFullDate(note.updatedAt)}`;
    }, 280);
  }

  // Formatting toolbar insert
  function applyFormat(fmt) {
    const ta = el.noteContent;
    const note = getActiveNote();
    if (!note) return;
    if (viewMode === 'preview') {
      viewMode = 'write';
      applyViewMode();
    }

    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const selected = ta.value.slice(start, end);
    let insert = '';
    let cursorOffset = 0;

    switch (fmt) {
      case 'heading':
        insert = `## ${selected || 'Heading'}`;
        break;
      case 'bold':
        insert = `**${selected || 'bold text'}**`;
        cursorOffset = selected ? 0 : -2;
        break;
      case 'italic':
        insert = `*${selected || 'italic text'}*`;
        cursorOffset = selected ? 0 : -1;
        break;
      case 'code':
        insert = `\`${selected || 'code'}\``;
        cursorOffset = selected ? 0 : -1;
        break;
      case 'bullet':
        insert = `\n- ${selected || 'List item'}`;
        break;
      case 'check':
        insert = `\n- [ ] ${selected || 'Task item'}`;
        break;
      case 'quote':
        insert = `\n> ${selected || 'Quote'}`;
        break;
      case 'date': {
        const stamp = new Date().toLocaleDateString(undefined, {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        });
        insert = stamp;
        break;
      }
      default:
        return;
    }

    ta.setRangeText(insert, start, end, 'end');
    if (cursorOffset !== 0) {
      const pos = ta.selectionEnd + cursorOffset;
      ta.setSelectionRange(pos, pos);
    }
    ta.focus();
    note.content = ta.value;
    note.updatedAt = Date.now();
    updateStats(note.content);
    scheduleSave();
    renderNotesList();
  }

  // Export & Import
  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function safeFilename(title, ext) {
    const base = (title || 'untitled-note')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'untitled-note';
    return `${base}.${ext}`;
  }

  function handleImport(file) {
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      if (file.name.endsWith('.json')) {
        try {
          const parsed = JSON.parse(text);
          if (Array.isArray(parsed)) {
            const valid = parsed.filter((item) => item && typeof item.content === 'string');
            if (valid.length === 0) throw new Error('Empty backup');
            const now = Date.now();
            valid.forEach((n) => {
              notes.unshift({
                id: generateId(),
                title: typeof n.title === 'string' ? n.title : 'Imported note',
                category: ['personal', 'work', 'ideas'].includes(n.category) ? n.category : 'personal',
                pinned: !!n.pinned,
                content: n.content,
                createdAt: n.createdAt || now,
                updatedAt: n.updatedAt || now,
              });
            });
            prefs.activeNoteId = notes[0].id;
            persistNotes();
            savePrefs();
            renderNotesList();
            renderActiveNote();
            showToast(`Imported ${valid.length} note${valid.length === 1 ? '' : 's'}`);
            return;
          }
        } catch {
          showToast('Invalid JSON backup file');
          return;
        }
      }

      const title = file.name.replace(/\.(txt|md)$/i, '');
      const now = Date.now();
      const note = {
        id: generateId(),
        title,
        category: 'personal',
        pinned: false,
        content: text,
        createdAt: now,
        updatedAt: now,
      };
      notes.unshift(note);
      prefs.activeNoteId = note.id;
      persistNotes();
      savePrefs();
      renderNotesList();
      renderActiveNote();
      showToast(`Imported "${title}"`);
    };
    reader.readAsText(file);
  }

  // Toast
  function showToast(msg, withUndo = false) {
    el.toastMsg.textContent = msg;
    el.toastUndoBtn.hidden = !withUndo;
    el.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, withUndo ? 5000 : 2400);
  }

  function hideToast() {
    el.toast.hidden = true;
    el.toastUndoBtn.hidden = true;
  }

  // Popovers & Mobile sidebar
  function closeAllPopovers() {
    el.fontPopover.hidden = true;
    el.fontBtn.setAttribute('aria-expanded', 'false');
    el.downloadPopover.hidden = true;
    el.downloadMenuBtn.setAttribute('aria-expanded', 'false');
  }

  function closeMobileSidebar() {
    el.appShell.classList.remove('mobile-sidebar-open');
  }

  // Event Listeners
  el.newNoteBtn.addEventListener('click', createNote);
  el.emptyNewNoteBtn.addEventListener('click', createNote);
  el.toastUndoBtn.addEventListener('click', undoDelete);

  el.notesList.addEventListener('click', (e) => {
    const btn = e.target.closest('.note-item');
    if (!btn || !btn.dataset.id) return;
    selectNote(btn.dataset.id);
    closeMobileSidebar();
  });

  el.notePreview.addEventListener('change', (e) => {
    const cb = e.target.closest('li.task-item input[type="checkbox"]');
    if (!cb) return;
    const li = cb.closest('li.task-item');
    if (!li) return;
    toggleTaskLine(Number(li.dataset.line), cb.checked);
  });

  el.searchInput.addEventListener('input', () => {
    searchQuery = el.searchInput.value;
    scheduleListRender(100);
  });

  el.filterBar.addEventListener('click', (e) => {
    const chip = e.target.closest('.filter-chip');
    if (!chip) return;
    activeFilter = chip.dataset.filter;
    el.filterBar.querySelectorAll('.filter-chip').forEach((c) => {
      c.classList.toggle('active', c === chip);
    });
    renderNotesList();
  });

  el.toggleSidebarBtn.addEventListener('click', () => {
    if (window.innerWidth <= 780) {
      el.appShell.classList.toggle('mobile-sidebar-open');
    } else {
      prefs.sidebarCollapsed = !prefs.sidebarCollapsed;
      savePrefs();
      applyPrefs();
    }
  });

  el.sidebarBackdrop.addEventListener('click', closeMobileSidebar);

  el.noteTitle.addEventListener('input', () => {
    const note = getActiveNote();
    if (!note) return;
    note.title = el.noteTitle.value;
    note.updatedAt = Date.now();
    scheduleListRender(150);
    scheduleSave();
  });

  el.noteTitle.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      el.noteContent.focus();
    }
  });

  el.noteContent.addEventListener('input', () => {
    const note = getActiveNote();
    if (!note) return;
    note.content = el.noteContent.value;
    note.updatedAt = Date.now();
    updateStats(note.content);
    scheduleListRender(150);
    scheduleSave();
  });

  el.noteContent.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const start = el.noteContent.selectionStart;
      const end = el.noteContent.selectionEnd;
      el.noteContent.setRangeText('  ', start, end, 'end');
      el.noteContent.dispatchEvent(new Event('input'));
    }
  });

  el.categorySelect.addEventListener('change', () => {
    const note = getActiveNote();
    if (!note) return;
    note.category = el.categorySelect.value;
    note.updatedAt = Date.now();
    persistNotes();
    renderNotesList();
  });

  el.writeModeBtn.addEventListener('click', () => {
    viewMode = 'write';
    applyViewMode();
    el.noteContent.focus();
  });

  el.previewModeBtn.addEventListener('click', () => {
    viewMode = 'preview';
    applyViewMode();
  });

  el.pinBtn.addEventListener('click', () => {
    const note = getActiveNote();
    if (!note) return;
    note.pinned = !note.pinned;
    persistNotes();
    el.pinBtn.setAttribute('aria-pressed', String(note.pinned));
    el.pinBtn.title = note.pinned ? 'Unpin note' : 'Pin note';
    renderNotesList();
    showToast(note.pinned ? 'Note pinned' : 'Note unpinned');
  });

  el.fontBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = el.fontPopover.hidden;
    closeAllPopovers();
    el.fontPopover.hidden = !open;
    el.fontBtn.setAttribute('aria-expanded', String(open));
  });

  el.fontFamilyGroup.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-font]');
    if (!btn) return;
    prefs.font = btn.dataset.font;
    savePrefs();
    applyPrefs();
  });

  el.fontDecBtn.addEventListener('click', () => {
    prefs.fontSize = Math.max(13, prefs.fontSize - 1);
    savePrefs();
    applyPrefs();
  });

  el.fontIncBtn.addEventListener('click', () => {
    prefs.fontSize = Math.min(22, prefs.fontSize + 1);
    savePrefs();
    applyPrefs();
  });

  el.copyBtn.addEventListener('click', async () => {
    const note = getActiveNote();
    if (!note) return;
    const text = note.title ? `${note.title}\n\n${note.content}` : note.content;
    try {
      await navigator.clipboard.writeText(text);
      showToast('Copied to clipboard');
    } catch {
      showToast('Copy failed');
    }
  });

  el.downloadMenuBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = el.downloadPopover.hidden;
    closeAllPopovers();
    el.downloadPopover.hidden = !open;
    el.downloadMenuBtn.setAttribute('aria-expanded', String(open));
  });

  el.downloadTxtBtn.addEventListener('click', () => {
    const note = getActiveNote();
    if (!note) return;
    const body = note.title ? `${note.title}\n\n${note.content}` : note.content;
    downloadFile(safeFilename(note.title, 'txt'), body, 'text/plain;charset=utf-8');
    closeAllPopovers();
    showToast('Downloaded .txt');
  });

  el.downloadMdBtn.addEventListener('click', () => {
    const note = getActiveNote();
    if (!note) return;
    const body = note.title ? `# ${note.title}\n\n${note.content}` : note.content;
    downloadFile(safeFilename(note.title, 'md'), body, 'text/markdown;charset=utf-8');
    closeAllPopovers();
    showToast('Downloaded .md');
  });

  el.printNoteBtn.addEventListener('click', () => {
    closeAllPopovers();
    window.print();
  });

  el.themeBtn.addEventListener('click', () => {
    prefs.theme = prefs.theme === 'dark' ? 'light' : 'dark';
    savePrefs();
    applyPrefs();
  });

  el.deleteBtn.addEventListener('click', deleteActiveNote);

  el.formatBar.addEventListener('click', (e) => {
    const btn = e.target.closest('.fmt-btn');
    if (!btn) return;
    applyFormat(btn.dataset.fmt);
  });

  el.importBtn.addEventListener('click', () => el.importFileInput.click());
  el.importFileInput.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) handleImport(file);
    el.importFileInput.value = '';
  });

  el.exportAllBtn.addEventListener('click', () => {
    const stamp = new Date().toISOString().slice(0, 10);
    downloadFile(`notepad-backup-${stamp}.json`, JSON.stringify(notes, null, 2), 'application/json');
    showToast('Backup exported');
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.menu-wrap')) closeAllPopovers();
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (prefs.sidebarCollapsed) {
        prefs.sidebarCollapsed = false;
        applyPrefs();
      }
      if (window.innerWidth <= 780) el.appShell.classList.add('mobile-sidebar-open');
      el.searchInput.focus();
      el.searchInput.select();
    } else if (mod && e.key.toLowerCase() === 's') {
      e.preventDefault();
      persistNotes();
      el.saveDot.classList.remove('saving');
      el.saveStatus.textContent = 'Saved locally';
      showToast('Saved');
    } else if (mod && e.key.toLowerCase() === 'e') {
      e.preventDefault();
      viewMode = viewMode === 'write' ? 'preview' : 'write';
      applyViewMode();
    } else if (e.altKey && e.key.toLowerCase() === 'n') {
      e.preventDefault();
      createNote();
    } else if (e.key === 'Escape') {
      closeAllPopovers();
      closeMobileSidebar();
    }
  });

  // PWA install prompt & offline service worker
  let deferredInstallPrompt = null;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (el.installAppBtn) el.installAppBtn.hidden = false;
  });

  if (el.installAppBtn) {
    el.installAppBtn.addEventListener('click', async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      const { outcome } = await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      el.installAppBtn.hidden = true;
      if (outcome === 'accepted') showToast('App installed!');
    });
  }

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    if (el.installAppBtn) el.installAppBtn.hidden = true;
    showToast('Notepad added to home screen');
  });

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  window.addEventListener('pagehide', flushSave);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushSave();
  });

  // Init
  applyPrefs();
  renderNotesList();
  renderActiveNote();
})();
