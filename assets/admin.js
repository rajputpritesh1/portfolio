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

const ensureDefaults = data => {
  if (!data || typeof data !== 'object') return data;
  data.seo = data.seo || {};
  data.nav = data.nav || { links: [] };
  data.nav.links = Array.isArray(data.nav.links) ? data.nav.links : [];
  data.hero = data.hero || {};
  data.hero.availability = data.hero.availability || { show: true, label: '' };
  data.hero.primaryAction = data.hero.primaryAction || { label: '', href: '' };
  data.hero.secondaryAction = data.hero.secondaryAction || { label: '', href: '', external: true };
  data.hero.resumeAction = data.hero.resumeAction || { label: 'Print / Save CV', href: '#print-cv' };
  data.marquee = Array.isArray(data.marquee) ? data.marquee : [];
  data.facts = Array.isArray(data.facts) ? data.facts : [];
  data.work = data.work || { filters: [], featured: [], more: [] };
  data.work.filters = Array.isArray(data.work.filters) ? data.work.filters : [];
  data.work.featured = Array.isArray(data.work.featured) ? data.work.featured : [];
  data.work.more = Array.isArray(data.work.more) ? data.work.more : [];
  data.github = data.github || { enabled: true, username: 'rajputpritesh1', heading: 'Open source on GitHub', subtitle: '', maxRepos: 4 };
  data.experience = data.experience || { items: [] };
  data.experience.items = Array.isArray(data.experience.items) ? data.experience.items : [];
  data.skills = data.skills || { categories: [] };
  data.skills.categories = Array.isArray(data.skills.categories) ? data.skills.categories : [];
  data.learning = data.learning || { awards: [] };
  data.learning.awards = Array.isArray(data.learning.awards) ? data.learning.awards : [];
  data.testimonials = data.testimonials || { heading: 'Client & team notes', items: [] };
  data.testimonials.items = Array.isArray(data.testimonials.items) ? data.testimonials.items : [];
  data.contact = data.contact || { links: [], form: {} };
  data.contact.links = Array.isArray(data.contact.links) ? data.contact.links : [];
  data.contact.form = data.contact.form || { enabled: true, endpoint: '', heading: 'Send a quick brief', submitLabel: 'Send message' };
  data.footer = data.footer || {};
  return data;
};

const validateState = data => {
  if (!data || typeof data !== 'object') return 'Root JSON must be an object.';
  if (!data.hero?.firstName) return 'Hero first name is required.';
  if (!Array.isArray(data.work?.featured) || !Array.isArray(data.work?.more)) return 'work.featured and work.more must be arrays.';
  if (!data.contact?.email) return 'Contact email is required.';
  return null;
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

const checkboxToggle = (labelText, checked, onChange) =>
  el('label', { className: 'toggle-line' }, [
    el('input', { type: 'checkbox', checked, onChange: e => onChange(e.target.checked) }),
    document.createTextNode(labelText)
  ]);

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

const caseStudyEditor = proj => {
  proj.caseStudy = proj.caseStudy || { challenge: '', solution: '', impact: '' };
  const cs = proj.caseStudy;
  const hasAny = Boolean(cs.challenge || cs.solution || cs.impact);
  return el('details', { className: 'sub-box', ...(hasAny ? { open: '' } : {}) }, [
    el('summary', { text: 'Case study & optional details (Challenge, Solution, Outcome)' }),
    el('div', { className: 'field-grid' }, [
      field('Challenge', textArea(cs.challenge, v => { cs.challenge = v; persistDraft(); }, 'Problem the project solved…'), true),
      field('Solution', textArea(cs.solution, v => { cs.solution = v; persistDraft(); }, 'Architecture, stack, and key features…'), true),
      field('Outcome / Impact', textArea(cs.impact, v => { cs.impact = v; persistDraft(); }, 'Measurable results or shipped scope…'), true)
    ])
  ]);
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
    banner('Hero & Site Details', 'Edit your headline, availability badge, bio, resume button, portrait, navigation links, and SEO metadata.'),
    el('div', { className: 'card' }, [
      cardHeader('Hero Section'),
      el('div', { className: 'field-grid' }, [
        field('First name (Line 1)', textInput(h.firstName, v => { h.firstName = v; persistDraft(); })),
        field('Last name (Line 2)', textInput(h.lastName, v => { h.lastName = v; persistDraft(); })),
        checkboxToggle('Show availability pill above name', h.availability.show !== false, v => { h.availability.show = v; persistDraft(); }),
        field('Availability pill text', textInput(h.availability.label, v => { h.availability.label = v; persistDraft(); }, 'Open to full-stack roles…')),
        field('Intro / Bio', textArea(h.bio, v => { h.bio = v; persistDraft(); }), true),
        field('Primary CTA label', textInput(h.primaryAction.label, v => { h.primaryAction.label = v; persistDraft(); })),
        field('Primary CTA link', textInput(h.primaryAction.href, v => { h.primaryAction.href = v; persistDraft(); })),
        field('Secondary CTA label', textInput(h.secondaryAction.label, v => { h.secondaryAction.label = v; persistDraft(); })),
        field('Secondary CTA URL', textInput(h.secondaryAction.href, v => { h.secondaryAction.href = v; persistDraft(); }, 'https://...')),
        field('Resume / CV button label', textInput(h.resumeAction.label, v => { h.resumeAction.label = v; persistDraft(); }, 'Print / Save CV')),
        field('Resume / CV href (#print-cv or PDF path)', textInput(h.resumeAction.href, v => { h.resumeAction.href = v; persistDraft(); }, '#print-cv')),
        field('Portrait image path / URL', imgInput),
        field('Portrait alt text', textInput(h.imageAlt, v => { h.imageAlt = v; persistDraft(); }))
      ]),
      el('div', { className: 'portrait-preview' }, [
        imgPreview,
        el('div', {}, [
          el('strong', { text: 'Hero Portrait Preview' }),
          el('p', { className: 'hint', text: 'Use a relative path like pritesh.jpeg or upload an image via Upload Asset.' })
        ])
      ])
    ]),
    el('div', { className: 'card' }, [
      cardHeader('SEO, OpenGraph & Twitter Card'),
      el('div', { className: 'field-grid' }, [
        field('Page <title>', textInput(s.title, v => { s.title = v; persistDraft(); })),
        field('Canonical / Site URL', textInput(s.url, v => { s.url = v; persistDraft(); }, 'https://rajputpritesh1.github.io/portfolio/', 'url')),
        field('OG Title', textInput(s.ogTitle, v => { s.ogTitle = v; persistDraft(); })),
        field('OG / Twitter Image', textInput(s.ogImage, v => { s.ogImage = v; persistDraft(); }, 'pritesh.jpeg')),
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
  banner('Marquee & Highlights', 'Edit the scrolling tech ticker below the hero and the highlight stats.'),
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
    'Featured Projects & Filters',
    'Manage sticky poster cards, project filter pills, and optional case studies.',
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
        linkUrl: 'https://',
        repoUrl: '',
        image: '',
        caseStudy: { challenge: '', solution: '', impact: '' }
      });
      persistDraft();
      render();
    }
  ),
  el('div', { className: 'card' }, [
    el('div', { className: 'card-head' }, [
      el('div', { className: 'card-title', text: 'Section Headings & Filter Buttons' }),
      el('button', {
        type: 'button',
        className: 'mini-btn',
        text: '+ Add filter',
        onClick: () => { state.work.filters.push({ key: 'react', label: 'React' }); persistDraft(); render(); }
      })
    ]),
    el('div', { className: 'field-grid' }, [
      field('Work section heading', textInput(state.work.heading, v => { state.work.heading = v; persistDraft(); })),
      field('More projects heading', textInput(state.work.moreHeading, v => { state.work.moreHeading = v; persistDraft(); }))
    ]),
    ...state.work.filters.map((flt, idx) =>
      el('div', { className: 'card', style: 'padding:12px;background:var(--paper)' }, [
        el('div', { className: 'field-grid-3' }, [
          field('Filter key (lowercase)', textInput(flt.key, v => { flt.key = v.trim().toLowerCase(); persistDraft(); })),
          field('Button label', textInput(flt.label, v => { flt.label = v; persistDraft(); })),
          el('div', { className: 'card-tools', style: 'align-self:end' }, [
            el('button', { type: 'button', className: 'mini-btn', text: '↑', onClick: () => moveItem(state.work.filters, idx, -1) }),
            el('button', { type: 'button', className: 'mini-btn', text: '↓', onClick: () => moveItem(state.work.filters, idx, 1) }),
            el('button', { type: 'button', className: 'mini-btn del', text: 'Remove', onClick: () => removeItem(state.work.filters, idx) })
          ])
        ])
      ])
    )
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
        field('Live link URL (optional)', textInput(proj.linkUrl, v => { proj.linkUrl = v; persistDraft(); }, 'https://...', 'url')),
        field('GitHub repo URL (optional)', textInput(proj.repoUrl, v => { proj.repoUrl = v; persistDraft(); }, 'https://github.com/...', 'url')),
        field('Screenshot path / URL (optional)', textInput(proj.image, v => { proj.image = v; persistDraft(); }, 'assets/screenshots/app.png'))
      ]),
      el('div', {}, [
        el('div', { style: 'font-weight:600;font-size:.84rem;color:var(--soft);margin-bottom:6px', text: 'Tech chips' }),
        chipEditor(proj.chips, 'Add chip (press Enter)…')
      ]),
      caseStudyEditor(proj)
    ]);
  })
];

const renderMoreProjectsTab = () => [
  banner(
    'More Projects',
    'Rows listed under "More projects" with optional GitHub links and case study modals.',
    '+ Add Project',
    () => {
      state.work.more.unshift({
        title: 'New Project',
        url: 'https://',
        repoUrl: '',
        image: '',
        description: 'Short summary of the build.',
        stack: 'HTML5, Tailwind CSS, JavaScript',
        tags: ['js'],
        caseStudy: { challenge: '', solution: '', impact: '' }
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
        field('Live URL (leave blank if internal)', textInput(proj.url, v => { proj.url = v; persistDraft(); }, 'https://...', 'url')),
        field('GitHub repo URL (optional)', textInput(proj.repoUrl, v => { proj.repoUrl = v; persistDraft(); }, 'https://github.com/...', 'url')),
        field('Screenshot path / URL (optional)', textInput(proj.image, v => { proj.image = v; persistDraft(); }, 'assets/screenshots/app.png')),
        field('Description', textArea(proj.description, v => { proj.description = v; persistDraft(); }), true),
        field('Tech stack summary', textInput(proj.stack, v => { proj.stack = v; persistDraft(); })),
        field('Filter tags', tagCheckboxes(proj.tags, tags => { proj.tags = tags; persistDraft(); }))
      ]),
      caseStudyEditor(proj)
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

const renderExtrasTab = () => {
  const g = state.github;
  const t = state.testimonials;
  return [
    banner(
      'GitHub Feed & Testimonials',
      'Configure live GitHub repository fetching and client/team quotes (section stays hidden until you add at least one quote).',
      '+ Add Testimonial',
      () => {
        t.items.push({ quote: 'Great delivery and communication.', author: 'Client Name', role: 'Founder', project: 'Project Name' });
        persistDraft();
        render();
      }
    ),
    el('div', { className: 'card' }, [
      cardHeader('Live GitHub Activity'),
      checkboxToggle('Show live GitHub repositories section', g.enabled !== false, v => { g.enabled = v; persistDraft(); }),
      el('div', { className: 'field-grid' }, [
        field('GitHub username', textInput(g.username, v => { g.username = v; persistDraft(); }, 'rajputpritesh1')),
        field('Max repos to show (1–8)', el('input', {
          type: 'number',
          min: 1,
          max: 8,
          value: g.maxRepos ?? 4,
          onInput: e => { g.maxRepos = Number(e.target.value) || 4; persistDraft(); }
        })),
        field('Section heading', textInput(g.heading, v => { g.heading = v; persistDraft(); })),
        field('Subtitle', textInput(g.subtitle, v => { g.subtitle = v; persistDraft(); }))
      ])
    ]),
    el('div', { className: 'card' }, [
      cardHeader('Testimonials Section'),
      field('Section heading', textInput(t.heading, v => { t.heading = v; persistDraft(); }))
    ]),
    ...t.items.map((item, idx) =>
      el('div', { className: 'card' }, [
        cardHeader(item.author || `Testimonial #${idx + 1}`, t.items, idx),
        el('div', { className: 'field-grid' }, [
          field('Quote', textArea(item.quote, v => { item.quote = v; persistDraft(); }), true),
          field('Author name', textInput(item.author, v => { item.author = v; persistDraft(); })),
          field('Role / Company', textInput(item.role, v => { item.role = v; persistDraft(); })),
          field('Project name (optional)', textInput(item.project, v => { item.project = v; persistDraft(); }), true)
        ])
      ])
    )
  ];
};

const renderContactTab = () => {
  const c = state.contact;
  const f = state.footer;
  const form = c.form;
  return [
    banner('Contact & Footer', 'Update your email, inquiry form endpoint, social links, and footer text.'),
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
      cardHeader('Quick Inquiry Form'),
      checkboxToggle('Show quick inquiry form in Contact section', form.enabled !== false, v => { form.enabled = v; persistDraft(); }),
      el('div', { className: 'field-grid' }, [
        field('Form heading', textInput(form.heading, v => { form.heading = v; persistDraft(); }, 'Send a quick brief')),
        field('Submit button label', textInput(form.submitLabel, v => { form.submitLabel = v; persistDraft(); }, 'Send message')),
        field('Form endpoint URL (Formspree / Web3Forms; leave blank for mailto fallback)', textInput(form.endpoint, v => { form.endpoint = v; persistDraft(); }, 'https://formspree.io/f/...', 'url'), true)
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
              const parsed = ensureDefaults(JSON.parse(editor.value));
              const err = validateState(parsed);
              if (err) { notify(`Validation error: ${err}`); return; }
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
    extras: renderExtrasTab,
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

// Safe Uint8Array -> base64 encoder (chunked to avoid call stack overflow on large files)
const bytesToBase64 = bytes => {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
};

// Shared GitHub Contents API commit helper
const commitToGitHub = async ({ owner, repo, branch, path, token, message, base64Content, statusEl }) => {
  const api = `https://api.github.com/repos/${owner}/${repo}/contents/${path}`;
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json'
  };

  statusEl.textContent = 'Checking existing file…';
  let sha;
  const getRes = await fetch(`${api}?ref=${encodeURIComponent(branch)}`, { headers });
  if (getRes.ok) {
    const existing = await getRes.json();
    sha = existing.sha;
  } else if (getRes.status !== 404) {
    const err = await getRes.json().catch(() => ({}));
    throw new Error(err.message || `HTTP ${getRes.status}`);
  }

  statusEl.textContent = `Committing ${path}…`;
  const putRes = await fetch(api, {
    method: 'PUT',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, content: base64Content, branch, ...(sha ? { sha } : {}) })
  });
  if (!putRes.ok) {
    const err = await putRes.json().catch(() => ({}));
    throw new Error(err.message || `HTTP ${putRes.status}`);
  }
};

// Download JSON fallback
const downloadJson = () => {
  const err = validateState(state);
  if (err) { notify(`Validation error: ${err}`); return; }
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
  const err = validateState(state);
  if (err) { notify(`Validation error: ${err}`); return; }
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
    } catch (e) {
      if (e.name === 'AbortError') return;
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
    const parsed = ensureDefaults(JSON.parse(await file.text()));
    const err = validateState(parsed);
    if (err) throw new Error(err);
    state = parsed;
    persistDraft();
    render();
    notify(`Imported ${file.name}`);
  } catch (err) {
    notify(`Could not import JSON: ${err.message}`);
  }
  fileImport.value = '';
});

// Reset to live data/portfolio.json
const loadLiveJson = async (clearDraft = false) => {
  const res = await fetch(JSON_PATH, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const live = ensureDefaults(await res.json());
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
  const err = validateState(state);
  if (err) { notify(`Validation error: ${err}`); return; }
  ghStatus.textContent = '';
  ghToken.value = sessionStorage.getItem('gh_pat_tmp') || ghToken.value;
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
  try {
    const contentBytes = new TextEncoder().encode(`${JSON.stringify(state, null, 2)}\n`);
    await commitToGitHub({
      owner,
      repo,
      branch,
      path,
      token,
      message,
      base64Content: bytesToBase64(contentBytes),
      statusEl: ghStatus
    });
    isDraft = false;
    localStorage.removeItem(DRAFT_KEY);
    updateBadge();
    ghModal.close();
    notify('Published data/portfolio.json to GitHub');
  } catch (err) {
    ghStatus.textContent = `Error: ${err.message}`;
  }
});

// Upload Asset modal (images / PDF resume)
const assetModal = document.getElementById('asset-modal');
const assetStatus = document.getElementById('asset-status');
const assetToken = document.getElementById('asset-token');
const assetFile = document.getElementById('asset-file');
const assetPath = document.getElementById('asset-path');

assetFile.addEventListener('change', () => {
  const file = assetFile.files[0];
  if (!file || assetPath.value.trim()) return;
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  assetPath.value = isPdf ? file.name : `assets/screenshots/${file.name.replace(/\s+/g, '-')}`;
});

document.getElementById('btn-upload-asset').addEventListener('click', () => {
  assetStatus.textContent = '';
  assetToken.value = sessionStorage.getItem('gh_pat_tmp') || assetToken.value;
  assetModal.showModal();
});
document.getElementById('close-asset').addEventListener('click', () => assetModal.close());

document.getElementById('asset-form').addEventListener('submit', async e => {
  e.preventDefault();
  const file = assetFile.files[0];
  if (!file) return;
  const owner = document.getElementById('asset-owner').value.trim();
  const repo = document.getElementById('asset-repo').value.trim();
  const branch = document.getElementById('asset-branch').value.trim();
  const path = assetPath.value.trim().replace(/^\/+/, '');
  const token = assetToken.value.trim();
  const message = document.getElementById('asset-msg').value.trim();

  sessionStorage.setItem('gh_pat_tmp', token);
  try {
    const buffer = await file.arrayBuffer();
    await commitToGitHub({
      owner,
      repo,
      branch,
      path,
      token,
      message,
      base64Content: bytesToBase64(new Uint8Array(buffer)),
      statusEl: assetStatus
    });
    assetModal.close();
    assetFile.value = '';
    notify(`Uploaded ${path} to GitHub`);
  } catch (err) {
    assetStatus.textContent = `Error: ${err.message}`;
  }
});

// Boot
(async () => {
  try {
    const draftRaw = localStorage.getItem(DRAFT_KEY);
    if (draftRaw) {
      state = ensureDefaults(JSON.parse(draftRaw));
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
