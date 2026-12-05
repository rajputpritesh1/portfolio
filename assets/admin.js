const DRAFT_KEY = 'portfolio_admin_draft_v1';
const JSON_PATH = 'data/portfolio.json';

let state = null;
let activeTab = 'hero';
let fileHandle = null;
let isDraft = false;

const root = document.getElementById('editor-root');
const statusBadge = document.getElementById('status-badge');
const toastEl = document.getElementById('toast');
let toastTimer = null;

const notify = msg => {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2800);
};

const updateBadge = () => {
  statusBadge.classList.remove('draft', 'linked');
  if (fileHandle) {
    statusBadge.textContent = isDraft ? 'Linked file · Unsaved edits' : `Linked: ${fileHandle.name}`;
    statusBadge.classList.add(isDraft ? 'draft' : 'linked');
  } else if (isDraft) {
    statusBadge.textContent = 'Draft in browser';
    statusBadge.classList.add('draft');
  } else {
    statusBadge.textContent = 'Synced with data/portfolio.json';
  }
};

const persistDraft = () => {
  isDraft = true;
  try { localStorage.setItem(DRAFT_KEY, JSON.stringify(state)); } catch {}
  updateBadge();
};

const el = (tag, attrs = {}, children = []) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null) continue;
    if (k === 'className') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k === 'value') node.value = v;
    else if (k === 'checked') node.checked = Boolean(v);
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
    else node.setAttribute(k, v);
  }
  for (const child of children) {
    if (child !== null && child !== undefined) node.append(child);
  }
  return node;
};

const field = (labelText, inputEl, full = false) =>
  el('label', { className: full ? 'full' : '' }, [document.createTextNode(labelText), inputEl]);

const textInput = (val, onInput, placeholder = '', type = 'text') =>
  el('input', { type, value: val ?? '', placeholder, onInput: e => onInput(e.target.value) });

const textArea = (val, onInput, placeholder = '') =>
  el('textarea', { value: val ?? '', placeholder, onInput: e => onInput(e.target.value) });

const moveItem = (arr, idx, dir) => {
  const next = idx + dir;
  if (next < 0 || next >= arr.length) return;
  [arr[idx], arr[next]] = [arr[next], arr[idx]];
  persistDraft();
  render();
};

const removeItem = (arr, idx) => {
  arr.splice(idx, 1);
  persistDraft();
  render();
};

const cardHeader = (titleNode, arr, idx) =>
  el('div', { className: 'card-head' }, [
    el('div', { className: 'card-title' }, [typeof titleNode === 'string' ? document.createTextNode(titleNode) : titleNode]),
    arr ? el('div', { className: 'card-tools' }, [
      el('button', { type: 'button', className: 'mini-btn', text: '↑', title: 'Move up', onClick: () => moveItem(arr, idx, -1) }),
      el('button', { type: 'button', className: 'mini-btn', text: '↓', title: 'Move down', onClick: () => moveItem(arr, idx, 1) }),
      el('button', { type: 'button', className: 'mini-btn del', text: 'Remove', onClick: () => removeItem(arr, idx) })
    ]) : null
  ]);

const tagCheckboxes = (selected, onChange) => {
  const available = (state.work?.filters || [])
    .filter(f => f.key !== 'all')
    .map(f => ({ key: f.key, label: f.label }));
  const set = new Set(Array.isArray(selected) ? selected : []);
  return el('div', { className: 'check-row' }, available.map(opt =>
    el('label', { className: 'check-pill' }, [
      el('input', {
        type: 'checkbox',
        checked: set.has(opt.key),
        onChange: e => {
          if (e.target.checked) set.add(opt.key);
          else set.delete(opt.key);
          onChange([...set]);
        }
      }),
      document.createTextNode(opt.label)
    ])
  ));
};

const chipEditor = (items, placeholder, onUpdate) => {
  const wrap = el('div', { className: 'card', style: 'padding:14px;background:var(--paper)' });
  const listEl = el('div', { className: 'chip-list' });
  const input = el('input', { type: 'text', placeholder });

  const redrawChips = () => {
    listEl.replaceChildren(...items.map((val, idx) =>
      el('span', { className: 'chip-edit' }, [
        document.createTextNode(val),
        el('button', {
          type: 'button',
          'aria-label': `Remove ${val}`,
          text: '×',
          onClick: () => {
            items.splice(idx, 1);
            persistDraft();
            redrawChips();
            if (onUpdate) onUpdate();
          }
        })
      ])
    ));
  };

  const addChip = () => {
    const parts = input.value.split(',').map(s => s.trim()).filter(Boolean);
    if (!parts.length) return;
    items.push(...parts);
    input.value = '';
    persistDraft();
    redrawChips();
    if (onUpdate) onUpdate();
  };

  input.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addChip();
    }
  });

  redrawChips();
  wrap.append(
    listEl,
    el('div', { className: 'inline-add' }, [
      input,
      el('button', { type: 'button', className: 'btn-sm', text: 'Add', onClick: addChip })
    ])
  );
  return wrap;
};

const banner = (title, desc, addLabel, onAdd) =>
  el('div', { className: 'sec-banner' }, [
    el('div', {}, [el('h1', { text: title }), el('p', { text: desc })]),
    addLabel ? el('button', { type: 'button', className: 'btn-sm primary', text: addLabel, onClick: onAdd }) : null
  ]);

const renderHeroTab = () => {
  const h = state.hero;
  const s = state.seo;
  const n = state.nav;

  const imgPreview = el('img', { src: h.image || 'pritesh.jpeg', alt: h.imageAlt || '' });
  const imgInput = textInput(h.image, v => {
    h.image = v;
    imgPreview.src = v || 'pritesh.jpeg';
    persistDraft();
  }, 'pritesh.jpeg');

  return [
    banner('Hero & Site Details', 'Edit your headline, bio, hero portrait, navigation links, and page metadata.'),
    el('div', { className: 'card' }, [
      cardHeader('Hero Section'),
      el('div', { className: 'field-grid' }, [
        field('First name (Line 1)', textInput(h.firstName, v => { h.firstName = v; persistDraft(); })),
        field('Last name (Line 2)', textInput(h.lastName, v => { h.lastName = v; persistDraft(); })),
        field('Intro / Bio', textArea(h.bio, v => { h.bio = v; persistDraft(); }), true),
        field('Primary CTA label', textInput(h.primaryAction.label, v => { h.primaryAction.label = v; persistDraft(); })),
        field('Primary CTA link', textInput(h.primaryAction.href, v => { h.primaryAction.href = v; persistDraft(); })),
        field('Secondary CTA label', textInput(h.secondaryAction.label, v => { h.secondaryAction.label = v; persistDraft(); })),
        field('Secondary CTA URL', textInput(h.secondaryAction.href, v => { h.secondaryAction.href = v; persistDraft(); }, 'https://...')),
        field('Portrait image path / URL', imgInput),
        field('Portrait alt text', textInput(h.imageAlt, v => { h.imageAlt = v; persistDraft(); }))
      ]),
      el('div', { className: 'portrait-preview' }, [
        imgPreview,
        el('div', {}, [
          el('strong', { text: 'Hero Portrait Preview' }),
          el('p', { className: 'hint', text: 'Use a relative path like pritesh.jpeg or assets/photo.jpg in your repo.' })
        ])
      ])
    ]),
    el('div', { className: 'card' }, [
      cardHeader('SEO & OpenGraph'),
      el('div', { className: 'field-grid' }, [
        field('Page <title>', textInput(s.title, v => { s.title = v; persistDraft(); })),
        field('OG Title', textInput(s.ogTitle, v => { s.ogTitle = v; persistDraft(); })),
        field('Meta Description', textArea(s.description, v => { s.description = v; persistDraft(); })),
        field('OG Description', textArea(s.ogDescription, v => { s.ogDescription = v; persistDraft(); }))
      ])
    ]),
    el('div', { className: 'card' }, [
      el('div', { className: 'card-head' }, [
        el('div', { className: 'card-title', text: 'Navigation Bar' }),
        el('button', {
          type: 'button',
          className: 'mini-btn',
          text: '+ Add nav link',
          onClick: () => { n.links.push({ label: 'New Link', href: '#work' }); persistDraft(); render(); }
        })
      ]),
      el('div', { className: 'field-grid-3' }, [
        field('Brand text', textInput(n.brand, v => { n.brand = v; persistDraft(); })),
        field('Right CTA label', textInput(n.ctaLabel, v => { n.ctaLabel = v; persistDraft(); })),
        field('Right CTA href', textInput(n.ctaHref, v => { n.ctaHref = v; persistDraft(); }))
      ]),
      ...n.links.map((link, idx) =>
        el('div', { className: 'card', style: 'padding:12px;background:var(--paper)' }, [
          el('div', { className: 'field-grid-3' }, [
            field('Label', textInput(link.label, v => { link.label = v; persistDraft(); })),
            field('Href', textInput(link.href, v => { link.href = v; persistDraft(); })),
            el('div', { className: 'card-tools', style: 'align-self:end' }, [
              el('button', { type: 'button', className: 'mini-btn', text: '↑', onClick: () => moveItem(n.links, idx, -1) }),
              el('button', { type: 'button', className: 'mini-btn', text: '↓', onClick: () => moveItem(n.links, idx, 1) }),
              el('button', { type: 'button', className: 'mini-btn del', text: 'Remove', onClick: () => removeItem(n.links, idx) })
            ])
          ])
        ])
      )
    ])
  ];
};

const renderHighlightsTab = () => [
  banner('Marquee & Highlights', 'Edit the scrolling tech ticker below the hero and the 4 highlight stats.'),
  el('div', { className: 'card' }, [
    cardHeader('Scrolling Tech Band'),
    chipEditor(state.marquee, 'Add technology (press Enter or comma)…')
  ]),
  el('div', { className: 'sec-banner', style: 'padding-top:8px' }, [
    el('div', {}, [el('h2', { text: 'Highlight Facts' })]),
    el('button', {
      type: 'button',
      className: 'btn-sm primary',
      text: '+ Add Fact',
      onClick: () => { state.facts.push({ value: '10+', label: 'new milestone description' }); persistDraft(); render(); }
    })
  ]),
  ...state.facts.map((fact, idx) =>
    el('div', { className: 'card' }, [
      cardHeader(`Fact #${idx + 1}`, state.facts, idx),
      el('div', { className: 'field-grid' }, [
        field('Big number / value', textInput(fact.value, v => { fact.value = v; persistDraft(); })),
        field('Description', textInput(fact.label, v => { fact.label = v; persistDraft(); }))
      ])
    ])
  )
];

const renderFeaturedTab = () => [
  banner(
    'Featured Projects',
    'Large sticky poster cards shown at the top of the Work section.',
    '+ Add Featured Project',
    () => {
      state.work.featured.push({
        title: 'New Project',
        kind: 'Web application',
        description: 'Describe what you built and the impact.',
        chips: ['JavaScript'],
        tags: ['js'],
        theme: 'blue',
        linkLabel: 'Visit site',
        linkUrl: 'https://'
      });
      persistDraft();
      render();
    }
  ),
  el('div', { className: 'card' }, [
    cardHeader('Section Heading & Filters'),
    el('div', { className: 'field-grid' }, [
      field('Work section heading', textInput(state.work.heading, v => { state.work.heading = v; persistDraft(); })),
      field('More projects heading', textInput(state.work.moreHeading, v => { state.work.moreHeading = v; persistDraft(); }))
    ])
  ]),
  ...state.work.featured.map((proj, idx) => {
    const dot = el('span', { className: `theme-dot theme-${proj.theme}` });
    const themeSel = el('select', {
      onChange: e => {
        proj.theme = e.target.value;
        dot.className = `theme-dot theme-${proj.theme}`;
        persistDraft();
      }
    }, ['blue', 'lime', 'coral', 'violet'].map(t =>
      el('option', { value: t, text: t.charAt(0).toUpperCase() + t.slice(1), ...(proj.theme === t ? { selected: '' } : {}) })
    ));

    return el('div', { className: 'card' }, [
      cardHeader(el('span', { style: 'display:inline-flex;align-items:center;gap:8px' }, [dot, document.createTextNode(proj.title || `Featured #${idx + 1}`)]), state.work.featured, idx),
      el('div', { className: 'field-grid' }, [
        field('Project title', textInput(proj.title, v => { proj.title = v; persistDraft(); })),
        field('Project type / subtitle', textInput(proj.kind, v => { proj.kind = v; persistDraft(); })),
        field('Description', textArea(proj.description, v => { proj.description = v; persistDraft(); }), true),
        field('Card color theme', themeSel),
        field('Filter tags', tagCheckboxes(proj.tags, tags => { proj.tags = tags; persistDraft(); })),
        field('Live link text (optional)', textInput(proj.linkLabel, v => { proj.linkLabel = v; persistDraft(); }, 'Visit the live site')),
        field('Live link URL (optional)', textInput(proj.linkUrl, v => { proj.linkUrl = v; persistDraft(); }, 'https://...', 'url'))
      ]),
      el('div', {}, [
        el('div', { style: 'font-weight:600;font-size:.84rem;color:var(--soft);margin-bottom:6px', text: 'Tech chips' }),
        chipEditor(proj.chips, 'Add chip (press Enter)…')
      ])
    ]);
  })
];

const renderMoreProjectsTab = () => [
  banner(
    'More Projects',
    'Rows listed under "More projects" (including all projects synced from Cognisutra).',
    '+ Add Project',
    () => {
      state.work.more.unshift({
        title: 'New Project',
        url: 'https://',
        description: 'Short summary of the build.',
        stack: 'HTML5, Tailwind CSS, JavaScript',
        tags: ['js']
      });
      persistDraft();
      render();
    }
  ),
  ...state.work.more.map((proj, idx) =>
    el('div', { className: 'card' }, [
      cardHeader(proj.title || `Project #${idx + 1}`, state.work.more, idx),
      el('div', { className: 'field-grid' }, [
        field('Project title', textInput(proj.title, v => { proj.title = v; persistDraft(); })),
        field('Project URL (leave blank if internal)', textInput(proj.url, v => { proj.url = v; persistDraft(); }, 'https://...', 'url')),
        field('Description', textArea(proj.description, v => { proj.description = v; persistDraft(); }), true),
        field('Tech stack summary', textInput(proj.stack, v => { proj.stack = v; persistDraft(); })),
        field('Filter tags', tagCheckboxes(proj.tags, tags => { proj.tags = tags; persistDraft(); }))
      ])
    ])
  )
];

const renderExperienceTab = () => [
  banner(
    'Experience',
    'Add, edit, reorder, or remove your work experience entries.',
    '+ Add Role',
    () => {
      state.experience.items.unshift({
        period: '2026 to present',
        role: 'Job Title',
        org: 'Company Name, City',
        summary: 'Key responsibilities and shipped outcomes.'
      });
      persistDraft();
      render();
    }
  ),
  el('div', { className: 'card' }, [
    field('Section heading', textInput(state.experience.heading, v => { state.experience.heading = v; persistDraft(); }))
  ]),
  ...state.experience.items.map((job, idx) =>
    el('div', { className: 'card' }, [
      cardHeader(`${job.role || 'Role'} · ${job.period || ''}`, state.experience.items, idx),
      el('div', { className: 'field-grid' }, [
        field('Role / Title', textInput(job.role, v => { job.role = v; persistDraft(); })),
        field('Period', textInput(job.period, v => { job.period = v; persistDraft(); })),
        field('Company & Location', textInput(job.org, v => { job.org = v; persistDraft(); }), true),
        field('Summary', textArea(job.summary, v => { job.summary = v; persistDraft(); }), true)
      ])
    ])
  )
];

const renderSkillsTab = () => [
  banner(
    'Skills',
    'Manage skill categories and individual skill chips.',
    '+ Add Category',
    () => {
      state.skills.categories.push({ name: 'New Category', items: ['Skill 1'] });
      persistDraft();
      render();
    }
  ),
  el('div', { className: 'card' }, [
    field('Section heading', textInput(state.skills.heading, v => { state.skills.heading = v; persistDraft(); }))
  ]),
  ...state.skills.categories.map((cat, idx) =>
    el('div', { className: 'card' }, [
      cardHeader(cat.name || `Category #${idx + 1}`, state.skills.categories, idx),
      field('Category name', textInput(cat.name, v => { cat.name = v; persistDraft(); })),
      chipEditor(cat.items, 'Add skill (press Enter or comma)…')
    ])
  )
];

const renderLearningTab = () => {
  const l = state.learning;
  return [
    banner(
      'Awards, Education & Languages',
      'Edit your certificates, degree details, and spoken languages.',
      '+ Add Certificate / Award',
      () => {
        l.awards.unshift({ title: 'Certificate Title', issuer: 'Issuer, 2026' });
        persistDraft();
        render();
      }
    ),
    el('div', { className: 'card' }, [
      cardHeader('Education & Languages'),
      el('div', { className: 'field-grid' }, [
        field('Education heading', textInput(l.educationHeading, v => { l.educationHeading = v; persistDraft(); })),
        field('Degree', textInput(l.educationDegree, v => { l.educationDegree = v; persistDraft(); })),
        field('Institution & years', textInput(l.educationDetails, v => { l.educationDetails = v; persistDraft(); }), true),
        field('Languages heading', textInput(l.languagesHeading, v => { l.languagesHeading = v; persistDraft(); })),
        field('Languages list', textInput(l.languagesDetails, v => { l.languagesDetails = v; persistDraft(); }))
      ])
    ]),
    el('div', { className: 'card' }, [
      field('Certificates section heading', textInput(l.awardsHeading, v => { l.awardsHeading = v; persistDraft(); }))
    ]),
    ...l.awards.map((award, idx) =>
      el('div', { className: 'card' }, [
        cardHeader(award.title || `Award #${idx + 1}`, l.awards, idx),
        el('div', { className: 'field-grid' }, [
          field('Title', textInput(award.title, v => { award.title = v; persistDraft(); })),
          field('Issuer & year', textInput(award.issuer, v => { award.issuer = v; persistDraft(); }))
        ])
      ])
    )
  ];
};

const renderContactTab = () => {
  const c = state.contact;
  const f = state.footer;
  return [
    banner('Contact & Footer', 'Update your email, social links, and footer text.'),
    el('div', { className: 'card' }, [
      cardHeader('Contact Card'),
      el('div', { className: 'field-grid' }, [
        field('Heading', textInput(c.heading, v => { c.heading = v; persistDraft(); })),
        field('Email address', textInput(c.email, v => { c.email = v; persistDraft(); }, 'you@example.com', 'email')),
        field('Subtitle', textArea(c.subtitle, v => { c.subtitle = v; persistDraft(); }), true),
        field('Copy button label', textInput(c.copyButtonLabel, v => { c.copyButtonLabel = v; persistDraft(); }))
      ])
    ]),
    el('div', { className: 'card' }, [
      el('div', { className: 'card-head' }, [
        el('div', { className: 'card-title', text: 'Social Links' }),
        el('button', {
          type: 'button',
          className: 'mini-btn',
          text: '+ Add link',
          onClick: () => { c.links.push({ label: 'Website', url: 'https://' }); persistDraft(); render(); }
        })
      ]),
      ...c.links.map((link, idx) =>
        el('div', { className: 'card', style: 'padding:12px;background:var(--paper)' }, [
          el('div', { className: 'field-grid-3' }, [
            field('Label', textInput(link.label, v => { link.label = v; persistDraft(); })),
            field('URL', textInput(link.url, v => { link.url = v; persistDraft(); }, 'https://...', 'url')),
            el('div', { className: 'card-tools', style: 'align-self:end' }, [
              el('button', { type: 'button', className: 'mini-btn', text: '↑', onClick: () => moveItem(c.links, idx, -1) }),
              el('button', { type: 'button', className: 'mini-btn', text: '↓', onClick: () => moveItem(c.links, idx, 1) }),
              el('button', { type: 'button', className: 'mini-btn del', text: 'Remove', onClick: () => removeItem(c.links, idx) })
            ])
          ])
        ])
      )
    ]),
    el('div', { className: 'card' }, [
      cardHeader('Footer'),
      el('div', { className: 'field-grid' }, [
        field('Copyright text', textInput(f.copyright, v => { f.copyright = v; persistDraft(); })),
        field('Back to top label', textInput(f.topLabel, v => { f.topLabel = v; persistDraft(); }))
      ])
    ])
  ];
};

const renderRawTab = () => {
  const editor = el('textarea', { className: 'code', value: JSON.stringify(state, null, 2) });
  return [
    banner('Raw JSON', 'Inspect, copy, or paste raw data/portfolio.json directly.'),
    el('div', { className: 'card' }, [
      el('div', { className: 'card-tools' }, [
        el('button', {
          type: 'button',
          className: 'btn-sm primary',
          text: 'Apply Raw JSON',
          onClick: () => {
            try {
              const parsed = JSON.parse(editor.value);
              state = parsed;
              persistDraft();
              notify('Applied raw JSON to draft');
            } catch (err) {
              notify(`Invalid JSON: ${err.message}`);
            }
          }
        }),
        el('button', {
          type: 'button',
          className: 'btn-sm',
          text: 'Copy JSON',
          onClick: async () => {
            try {
              await navigator.clipboard.writeText(JSON.stringify(state, null, 2));
              notify('JSON copied to clipboard');
            } catch {
              notify('Select the JSON text to copy');
            }
          }
        })
      ]),
      editor
    ])
  ];
};

const render = () => {
  if (!state) return;
  const views = {
    hero: renderHeroTab,
    highlights: renderHighlightsTab,
    featured: renderFeaturedTab,
    more: renderMoreProjectsTab,
    experience: renderExperienceTab,
    skills: renderSkillsTab,
    learning: renderLearningTab,
    contact: renderContactTab,
    raw: renderRawTab
  };
  const nodes = (views[activeTab] || renderHeroTab)();
  root.replaceChildren(...nodes);
};

// Tab switching
document.getElementById('tabs').addEventListener('click', e => {
  const btn = e.target.closest('button[data-tab]');
  if (!btn) return;
  activeTab = btn.dataset.tab;
  document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-selected', b === btn));
  render();
});

// Download JSON fallback
const downloadJson = () => {
  const blob = new Blob([`${JSON.stringify(state, null, 2)}\n`], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'portfolio.json';
  a.click();
  URL.revokeObjectURL(url);
  notify('Downloaded portfolio.json — place it in data/portfolio.json');
};

document.getElementById('btn-download').addEventListener('click', downloadJson);

// Save directly to local data/portfolio.json via File System Access API
document.getElementById('btn-save-file').addEventListener('click', async () => {
  const payload = `${JSON.stringify(state, null, 2)}\n`;
  if ('showOpenFilePicker' in window) {
    try {
      if (!fileHandle) {
        const [picked] = await window.showOpenFilePicker({
          multiple: false,
          types: [{ description: 'Portfolio JSON', accept: { 'application/json': ['.json'] } }]
        });
        fileHandle = picked;
      }
      const writable = await fileHandle.createWritable();
      await writable.write(payload);
      await writable.close();
      isDraft = false;
      localStorage.removeItem(DRAFT_KEY);
      updateBadge();
      notify('Saved directly to portfolio.json');
      return;
    } catch (err) {
      if (err.name === 'AbortError') return;
    }
  }
  downloadJson();
});

// Import JSON
const fileImport = document.getElementById('file-import');
document.getElementById('btn-import').addEventListener('click', () => fileImport.click());
fileImport.addEventListener('change', async () => {
  const file = fileImport.files[0];
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    state = parsed;
    persistDraft();
    render();
    notify(`Imported ${file.name}`);
  } catch (err) {
    notify(`Could not parse JSON: ${err.message}`);
  }
  fileImport.value = '';
});

// Reset to live data/portfolio.json
const loadLiveJson = async (clearDraft = false) => {
  const res = await fetch(JSON_PATH, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const live = await res.json();
  if (clearDraft) {
    localStorage.removeItem(DRAFT_KEY);
    isDraft = false;
  }
  state = live;
  updateBadge();
  render();
};

document.getElementById('btn-reset').addEventListener('click', async () => {
  try {
    await loadLiveJson(true);
    notify('Reset to live data/portfolio.json');
  } catch (err) {
    notify(`Failed to reload ${JSON_PATH}: ${err.message}`);
  }
});

// GitHub Contents API publish modal
const ghModal = document.getElementById('github-modal');
const ghStatus = document.getElementById('gh-status');
const ghToken = document.getElementById('gh-token');
ghToken.value = sessionStorage.getItem('gh_pat_tmp') || '';

document.getElementById('btn-github').addEventListener('click', () => {
  ghStatus.textContent = '';
  ghModal.showModal();
});
document.getElementById('close-gh').addEventListener('click', () => ghModal.close());

document.getElementById('github-form').addEventListener('submit', async e => {
  e.preventDefault();
  const owner = document.getElementById('gh-owner').value.trim();
  const repo = document.getElementById('gh-repo').value.trim();
  const branch = document.getElementById('gh-branch').value.trim();
  const path = document.getElementById('gh-path').value.trim();
  const token = ghToken.value.trim();
  const message = document.getElementById('gh-msg').value.trim();

  sessionStorage.setItem('gh_pat_tmp', token);
  ghStatus.textContent = 'Fetching current file SHA…';

  try {
    const api = `https://api.github.com/repos/${owner}/${repo}/contents/${path}`;
    const headers = {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json'
    };

    let sha;
    const getRes = await fetch(`${api}?ref=${encodeURIComponent(branch)}`, { headers });
    if (getRes.ok) {
      const existing = await getRes.json();
      sha = existing.sha;
    } else if (getRes.status !== 404) {
      const err = await getRes.json().catch(() => ({}));
      throw new Error(err.message || `HTTP ${getRes.status}`);
    }

    ghStatus.textContent = 'Committing portfolio.json…';
    const contentBytes = new TextEncoder().encode(`${JSON.stringify(state, null, 2)}\n`);
    const binary = Array.from(contentBytes, b => String.fromCharCode(b)).join('');
    const content = btoa(binary);

    const putRes = await fetch(api, {
      method: 'PUT',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, content, branch, ...(sha ? { sha } : {}) })
    });

    if (!putRes.ok) {
      const err = await putRes.json().catch(() => ({}));
      throw new Error(err.message || `HTTP ${putRes.status}`);
    }

    isDraft = false;
    localStorage.removeItem(DRAFT_KEY);
    updateBadge();
    ghModal.close();
    notify('Published data/portfolio.json to GitHub');
  } catch (err) {
    ghStatus.textContent = `Error: ${err.message}`;
  }
});

// Boot
(async () => {
  try {
    const draftRaw = localStorage.getItem(DRAFT_KEY);
    if (draftRaw) {
      state = JSON.parse(draftRaw);
      isDraft = true;
      updateBadge();
      render();
      return;
    }
    await loadLiveJson(false);
  } catch (err) {
    root.innerHTML = '';
    root.append(
      el('div', { className: 'card' }, [
        el('h2', { text: 'Could not load data/portfolio.json' }),
        el('p', { text: `Serve this folder over HTTP (for example: python3 -m http.server) or import a portfolio.json file above. (${err.message})` })
      ])
    );
  }
})();
