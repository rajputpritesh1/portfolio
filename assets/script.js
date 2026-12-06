const DRAFT_KEY = 'portfolio_admin_draft_v1';
const THEME_KEY = 'portfolio_theme';

const el = (tag, attrs = {}, children = []) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null) continue;
    if (k === 'className') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
    else node.setAttribute(k, v);
  }
  for (const child of children) {
    if (child !== null && child !== undefined) node.append(child);
  }
  return node;
};

const safeHref = raw => {
  const s = String(raw || '').trim();
  if (!s) return '#';
  if (/^(https?:|mailto:|tel:|#|\/|\.)/i.test(s) || !/^[a-z]+:/i.test(s)) return s;
  return '#';
};

const letterSpans = text =>
  [...String(text || '')].map(ch =>
    el('span', { className: 'ch', 'aria-hidden': 'true', text: ch })
  );

// Theme toggle
const themeBtn = document.getElementById('theme-toggle');
const syncThemeBtn = () => {
  if (!themeBtn) return;
  const dark = document.documentElement.dataset.theme === 'dark';
  themeBtn.setAttribute('aria-pressed', String(dark));
  const label = themeBtn.querySelector('.theme-label');
  if (label) label.textContent = dark ? 'Light' : 'Dark';
};
syncThemeBtn();
if (themeBtn) {
  themeBtn.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem(THEME_KEY, next); } catch {}
    syncThemeBtn();
  });
}

// Name letters stretch toward the pointer
let letters = [...document.querySelectorAll('.ch')];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!calm && matchMedia('(pointer: fine)').matches) {
  let x = -999, y = -999, queued = false;
  const paint = () => {
    queued = false;
    const boxes = letters.map(l => l.getBoundingClientRect());
    letters.forEach((l, i) => {
      const b = boxes[i];
      const near = Math.max(0, 1 - Math.hypot(x - (b.left + b.width / 2), y - (b.top + b.height / 2)) / 320);
      l.style.fontVariationSettings = `"wght" ${800 - near * 560},"wdth" ${78 + near * 22},"opsz" 96`;
    });
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(paint); } };
  const hero = document.querySelector('.hero');
  if (hero) {
    hero.addEventListener('pointermove', e => { x = e.clientX; y = e.clientY; queue(); });
    hero.addEventListener('pointerleave', () => { x = y = -999; queue(); });
  }
}

// Resume / Print CV button handling
document.addEventListener('click', e => {
  const resumeTrigger = e.target.closest('.resume-btn');
  if (!resumeTrigger) return;
  if (resumeTrigger.getAttribute('href') === '#print-cv') {
    e.preventDefault();
    window.print();
  }
});

// Project filter + live search
const workSection = document.getElementById('work');
const searchInput = document.getElementById('project-search');
const emptyProjects = document.getElementById('empty-projects');
let activeFilter = 'all';

const applyWorkFilters = () => {
  if (!workSection) return;
  const query = (searchInput?.value || '').trim().toLowerCase();
  let count = 0;

  workSection.querySelectorAll('[data-tags]').forEach(node => {
    const tags = (node.dataset.tags || '').split(/\s+/).filter(Boolean);
    const matchTag = activeFilter === 'all' || tags.includes(activeFilter);
    const matchText = !query || node.textContent.toLowerCase().includes(query);
    const show = matchTag && matchText;
    node.hidden = !show;
    if (show) count++;
  });

  workSection.querySelector('.posters')?.classList.toggle('filtered', activeFilter !== 'all' || query !== '');
  const status = document.getElementById('status');
  if (status) status.textContent = `${count} projects shown`;
  if (emptyProjects) emptyProjects.hidden = count > 0;
};

if (workSection) {
  workSection.addEventListener('click', e => {
    const btn = e.target.closest('.filters button');
    if (!btn) return;
    activeFilter = btn.dataset.f || 'all';
    workSection.querySelectorAll('.filters button').forEach(b => b.setAttribute('aria-pressed', b === btn));
    applyWorkFilters();
  });
}
if (searchInput) {
  searchInput.addEventListener('input', applyWorkFilters);
}

// Case Study modal
const projectModal = document.getElementById('project-modal');
const pmClose = document.getElementById('pm-close');
if (pmClose && projectModal) {
  pmClose.addEventListener('click', () => projectModal.close());
  projectModal.addEventListener('click', e => {
    if (e.target === projectModal) projectModal.close();
  });
}

const openCaseStudy = proj => {
  if (!projectModal || !proj) return;
  const kindEl = document.getElementById('pm-kind');
  const titleEl = document.getElementById('pm-title');
  const imgEl = document.getElementById('pm-img');
  const descEl = document.getElementById('pm-desc');
  const studyWrap = document.getElementById('pm-study');
  const chWrap = document.getElementById('pm-challenge-wrap');
  const solWrap = document.getElementById('pm-solution-wrap');
  const impWrap = document.getElementById('pm-impact-wrap');
  const chEl = document.getElementById('pm-challenge');
  const solEl = document.getElementById('pm-solution');
  const impEl = document.getElementById('pm-impact');
  const chipsEl = document.getElementById('pm-chips');
  const actionsEl = document.getElementById('pm-actions');

  kindEl.textContent = proj.kind || (proj.stack ? 'Project details' : 'Case study');
  titleEl.textContent = proj.title || '';
  descEl.textContent = proj.description || '';

  if (proj.image) {
    imgEl.src = safeHref(proj.image);
    imgEl.alt = `${proj.title || 'Project'} preview`;
    imgEl.hidden = false;
  } else {
    imgEl.hidden = true;
    imgEl.removeAttribute('src');
  }

  const cs = proj.caseStudy || {};
  const hasStudy = Boolean(cs.challenge || cs.solution || cs.impact);
  studyWrap.hidden = !hasStudy;
  chWrap.hidden = !cs.challenge;
  solWrap.hidden = !cs.solution;
  impWrap.hidden = !cs.impact;
  chEl.textContent = cs.challenge || '';
  solEl.textContent = cs.solution || '';
  impEl.textContent = cs.impact || '';

  const chipItems = Array.isArray(proj.chips)
    ? proj.chips
    : String(proj.stack || '').split(',').map(s => s.trim()).filter(Boolean);
  chipsEl.replaceChildren(...chipItems.map(c => el('li', { text: c })));

  const btns = [];
  const liveUrl = proj.linkUrl || proj.url;
  if (liveUrl) {
    btns.push(el('a', {
      className: 'btn solid',
      href: safeHref(liveUrl),
      target: '_blank',
      rel: 'noopener',
      text: proj.linkLabel || 'Visit site'
    }));
  }
  if (proj.repoUrl) {
    btns.push(el('a', {
      className: 'btn',
      href: safeHref(proj.repoUrl),
      target: '_blank',
      rel: 'noopener',
      text: 'View source'
    }));
  }
  actionsEl.replaceChildren(...btns);
  projectModal.showModal();
};

// Copy email
const copy = document.getElementById('copy');
if (copy) {
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(copy.dataset.mail); copy.textContent = 'Email copied'; }
    catch { copy.textContent = 'Select the address above to copy'; }
    setTimeout(() => copy.textContent = copy.dataset.label || 'Copy email', 2500);
  });
}

// Contact form handling (Formspree/Web3Forms endpoint OR mailto fallback)
let activeContactEmail = 'contact.priteshrajput@gmail.com';
let contactFormEndpoint = '';
const contactForm = document.getElementById('contact-form');
const contactStatus = document.getElementById('contact-status');
const contactSubmit = document.getElementById('contact-submit');

if (contactForm) {
  contactForm.addEventListener('submit', async e => {
    e.preventDefault();
    const fd = new FormData(contactForm);
    const name = String(fd.get('name') || '').trim();
    const email = String(fd.get('email') || '').trim();
    const message = String(fd.get('message') || '').trim();
    if (!name || !email || !message) return;

    if (contactFormEndpoint) {
      if (contactSubmit) contactSubmit.disabled = true;
      if (contactStatus) contactStatus.textContent = 'Sending…';
      try {
        const res = await fetch(contactFormEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ name, email, message })
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        contactForm.reset();
        if (contactStatus) contactStatus.textContent = 'Message sent — thank you!';
      } catch {
        if (contactStatus) contactStatus.textContent = 'Could not send right now. Try emailing directly.';
      } finally {
        if (contactSubmit) contactSubmit.disabled = false;
      }
      return;
    }

    const subject = encodeURIComponent(`Portfolio inquiry from ${name}`);
    const body = encodeURIComponent(`Name: ${name}\nReply-to: ${email}\n\n${message}`);
    window.location.href = `mailto:${activeContactEmail}?subject=${subject}&body=${body}`;
    if (contactStatus) contactStatus.textContent = 'Opened your email app with this message.';
  });
}

// Navbar scroll state, active section & mobile drawer
const navWrap = document.querySelector('.nav-wrap');
const siteNav = document.getElementById('site-nav');
const navToggle = document.querySelector('.nav-toggle');

const setMenu = open => {
  if (!siteNav || !navToggle) return;
  siteNav.classList.toggle('open', open);
  navToggle.setAttribute('aria-expanded', open);
  navToggle.textContent = open ? 'Close' : 'Menu';
};

if (navToggle && siteNav && navWrap) {
  navToggle.addEventListener('click', () => setMenu(!siteNav.classList.contains('open')));
  siteNav.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });
  document.addEventListener('click', e => {
    if (siteNav.classList.contains('open') && !navWrap.contains(e.target)) setMenu(false);
  });
}

const onScroll = () => navWrap?.classList.toggle('scrolled', window.scrollY > 16);
onScroll();
window.addEventListener('scroll', onScroll, { passive: true });

let spyObserver = null;
const bindScrollSpy = () => {
  if (!('IntersectionObserver' in window) || !siteNav) return;
  if (spyObserver) spyObserver.disconnect();
  const navLinks = [...siteNav.querySelectorAll('a')];
  const sections = navLinks.map(a => {
    const href = a.getAttribute('href') || '';
    return href.startsWith('#') ? document.querySelector(href) : null;
  }).filter(Boolean);
  spyObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      navLinks.forEach(a => a.classList.toggle('active', a.getAttribute('href') === `#${entry.target.id}`));
    });
  }, { rootMargin: '-35% 0px -55% 0px' });
  sections.forEach(s => spyObserver.observe(s));
};
bindScrollSpy();

// Scroll-reveal animation
let revealObserver = null;
const bindReveals = () => {
  const nodes = [...document.querySelectorAll('.facts p, .more li, .jobs li, .gh-card, .quote-card')];
  if (!nodes.length) return;
  if (calm || !('IntersectionObserver' in window)) {
    nodes.forEach(n => n.classList.add('is-visible'));
    return;
  }
  if (revealObserver) revealObserver.disconnect();
  revealObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-visible');
      revealObserver.unobserve(entry.target);
    });
  }, { threshold: 0.08 });
  nodes.forEach(n => {
    n.classList.add('reveal');
    revealObserver.observe(n);
  });
};
bindReveals();

// GitHub live repositories section (cached in sessionStorage for 15 minutes)
const loadGitHubFeed = async cfg => {
  const section = document.getElementById('github-section');
  const grid = document.getElementById('gh-repos');
  const meta = document.getElementById('gh-profile-meta');
  const subtitle = document.getElementById('gh-subtitle');
  if (!section || !grid || !meta) return;

  if (!cfg || cfg.enabled === false || !cfg.username) {
    section.hidden = true;
    return;
  }

  const h2 = section.querySelector('h2');
  if (h2 && cfg.heading) h2.textContent = cfg.heading;
  if (subtitle && cfg.subtitle) subtitle.textContent = cfg.subtitle;

  const username = cfg.username.trim();
  const maxRepos = Math.max(1, Math.min(8, Number(cfg.maxRepos) || 4));
  const cacheKey = `gh_feed_v1_${username}`;
  let payload = null;

  try {
    const cached = sessionStorage.getItem(cacheKey);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Date.now() - parsed.ts < 15 * 60 * 1000) payload = parsed.data;
    }
  } catch {}

  if (!payload) {
    try {
      const [userRes, reposRes] = await Promise.all([
        fetch(`https://api.github.com/users/${encodeURIComponent(username)}`),
        fetch(`https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=12`)
      ]);
      if (!userRes.ok || !reposRes.ok) return;
      const user = await userRes.json();
      const repos = await reposRes.json();
      payload = { user, repos };
      try { sessionStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), data: payload })); } catch {}
    } catch {
      return;
    }
  }

  const { user, repos } = payload;
  if (!Array.isArray(repos) || !repos.length) return;

  const ownRepos = repos.filter(r => !r.fork);
  const picked = (ownRepos.length ? ownRepos : repos).slice(0, maxRepos);

  meta.replaceChildren(
    el('span', { className: 'gh-stat', text: `${user.public_repos ?? picked.length} public repos` }),
    el('span', { className: 'gh-stat', text: `${user.followers ?? 0} followers` }),
    el('a', {
      className: 'btn',
      href: safeHref(user.html_url || `https://github.com/${username}`),
      target: '_blank',
      rel: 'noopener',
      text: `@${username}`
    })
  );

  grid.replaceChildren(...picked.map(repo =>
    el('a', {
      className: 'gh-card',
      href: safeHref(repo.html_url),
      target: '_blank',
      rel: 'noopener'
    }, [
      el('div', {}, [
        el('h3', { text: repo.name }),
        el('p', { text: repo.description || 'Repository on GitHub.' })
      ]),
      el('div', { className: 'gh-foot' }, [
        repo.language ? el('span', { text: repo.language }) : null,
        el('span', { text: `★ ${repo.stargazers_count || 0}` }),
        el('span', { text: `Updated ${new Date(repo.updated_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}` })
      ])
    ])
  ));

  section.hidden = false;
  bindReveals();
};

// Hydrate portfolio from data/portfolio.json (or draft preview)
const renderPortfolio = data => {
  if (!data || typeof data !== 'object') return;

  if (data.seo) {
    if (data.seo.title) document.title = data.seo.title;
    const setMeta = (sel, attr, val) => {
      const node = document.querySelector(sel);
      if (node && val) node.setAttribute(attr, val);
    };
    setMeta('meta[name="description"]', 'content', data.seo.description);
    setMeta('meta[property="og:title"]', 'content', data.seo.ogTitle);
    setMeta('meta[property="og:description"]', 'content', data.seo.ogDescription);
    setMeta('meta[property="og:image"]', 'content', data.seo.ogImage);
    setMeta('meta[property="og:url"]', 'content', data.seo.url);
    setMeta('meta[name="twitter:card"]', 'content', data.seo.twitterCard);
    setMeta('meta[name="twitter:title"]', 'content', data.seo.ogTitle || data.seo.title);
    setMeta('meta[name="twitter:description"]', 'content', data.seo.ogDescription || data.seo.description);
    setMeta('meta[name="twitter:image"]', 'content', data.seo.ogImage);
    setMeta('link[rel="canonical"]', 'href', data.seo.url);

    const ldNode = document.getElementById('person-ld');
    if (ldNode && data.hero) {
      const fullName = `${data.hero.firstName || ''} ${data.hero.lastName || ''}`.trim();
      const sameAs = (data.contact?.links || []).map(l => l.url).filter(Boolean);
      ldNode.textContent = JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'Person',
        name: fullName || 'Pritesh Kumar',
        jobTitle: 'Full-Stack Developer',
        url: data.seo.url || window.location.href,
        email: data.contact?.email ? `mailto:${data.contact.email}` : undefined,
        sameAs
      });
    }
  }

  if (data.nav) {
    const logo = document.querySelector('.logo');
    if (logo && data.nav.brand) logo.textContent = data.nav.brand;
    if (Array.isArray(data.nav.links) && siteNav) {
      siteNav.replaceChildren(...data.nav.links.map(item =>
        el('a', { href: safeHref(item.href), text: item.label })
      ));
      bindScrollSpy();
    }
    const pill = document.querySelector('.nav-end .pill');
    if (pill) {
      if (data.nav.ctaLabel) pill.textContent = data.nav.ctaLabel;
      if (data.nav.ctaHref) pill.setAttribute('href', safeHref(data.nav.ctaHref));
    }
  }

  if (data.hero) {
    const avail = document.getElementById('avail-pill');
    if (avail) {
      const showAvail = data.hero.availability?.show !== false && Boolean(data.hero.availability?.label);
      avail.hidden = !showAvail;
      const span = avail.querySelector('span');
      if (span && data.hero.availability?.label) span.textContent = data.hero.availability.label;
    }

    const h1 = document.querySelector('.hero h1');
    if (h1) {
      const first = data.hero.firstName || '';
      const last = data.hero.lastName || '';
      h1.setAttribute('aria-label', `${first} ${last}`.trim());
      h1.replaceChildren(
        el('span', { className: 'line' }, letterSpans(first)),
        el('span', { className: 'line l2' }, letterSpans(last))
      );
      letters = [...h1.querySelectorAll('.ch')];
    }
    const bio = document.querySelector('.hero-foot p');
    if (bio && data.hero.bio !== undefined) bio.textContent = data.hero.bio;
    const actions = document.querySelector('.hero-foot .actions');
    if (actions) {
      const btns = [];
      if (data.hero.primaryAction?.label) {
        btns.push(el('a', {
          className: 'btn solid',
          href: safeHref(data.hero.primaryAction.href),
          text: data.hero.primaryAction.label
        }));
      }
      if (data.hero.secondaryAction?.label) {
        const ext = data.hero.secondaryAction.external !== false;
        btns.push(el('a', {
          className: 'btn',
          href: safeHref(data.hero.secondaryAction.href),
          target: ext ? '_blank' : undefined,
          rel: ext ? 'noopener' : undefined,
          text: data.hero.secondaryAction.label
        }));
      }
      if (data.hero.resumeAction?.label) {
        const href = safeHref(data.hero.resumeAction.href || '#print-cv');
        const isPrint = href === '#print-cv';
        btns.push(el('a', {
          className: 'btn resume-btn',
          id: 'resume-btn',
          href,
          target: isPrint ? undefined : '_blank',
          rel: isPrint ? undefined : 'noopener',
          text: data.hero.resumeAction.label
        }));
      }
      if (btns.length) actions.replaceChildren(...btns);
    }
    const img = document.querySelector('.hero-portrait img');
    if (img) {
      if (data.hero.image) img.setAttribute('src', safeHref(data.hero.image));
      if (data.hero.imageAlt !== undefined) img.setAttribute('alt', data.hero.imageAlt);
    }
  }

  if (Array.isArray(data.marquee)) {
    const track = document.querySelector('.band .track');
    if (track) {
      const items = [...data.marquee, ...data.marquee];
      const nodes = [];
      items.forEach(item => {
        nodes.push(el('span', { text: item }), el('i'));
      });
      track.replaceChildren(...nodes);
    }
  }

  if (Array.isArray(data.facts)) {
    const facts = document.querySelector('.facts');
    if (facts) {
      facts.replaceChildren(...data.facts.map(f =>
        el('p', {}, [el('b', { text: f.value }), document.createTextNode(` ${f.label || ''}`)])
      ));
    }
  }

  if (data.work && workSection) {
    const head = workSection.querySelector('.sec-head h2');
    if (head && data.work.heading) head.textContent = data.work.heading;
    const filters = workSection.querySelector('.filters');
    if (filters && Array.isArray(data.work.filters)) {
      activeFilter = data.work.filters[0]?.key || 'all';
      filters.replaceChildren(...data.work.filters.map((f, idx) =>
        el('button', {
          'data-f': f.key,
          'aria-pressed': idx === 0 ? 'true' : 'false',
          text: f.label
        })
      ));
    }
    const posters = workSection.querySelector('.posters');
    if (posters && Array.isArray(data.work.featured)) {
      posters.classList.remove('filtered');
      posters.replaceChildren(...data.work.featured.map((p, idx) => {
        const theme = ['blue', 'lime', 'coral', 'violet'].includes(p.theme) ? p.theme : 'blue';
        const tags = Array.isArray(p.tags) ? p.tags.join(' ') : '';
        const actionNodes = [];
        if (p.linkUrl && p.linkLabel) {
          actionNodes.push(el('a', {
            className: 'go',
            href: safeHref(p.linkUrl),
            target: '_blank',
            rel: 'noopener',
            text: p.linkLabel
          }));
        }
        if (p.repoUrl) {
          actionNodes.push(el('a', {
            className: 'go ghost',
            href: safeHref(p.repoUrl),
            target: '_blank',
            rel: 'noopener',
            text: 'GitHub'
          }));
        }
        const cs = p.caseStudy || {};
        if (cs.challenge || cs.solution || cs.impact || p.image) {
          actionNodes.push(el('button', {
            type: 'button',
            className: 'go ghost',
            text: 'Case study',
            onClick: () => openCaseStudy(p)
          }));
        }

        const headChildren = [
          el('div', {}, [
            el('h3', { text: p.title }),
            el('p', { className: 'kind', text: p.kind })
          ])
        ];
        if (p.image) {
          headChildren.push(el('img', {
            className: 'poster-img',
            src: safeHref(p.image),
            alt: `${p.title || 'Project'} screenshot`,
            loading: 'lazy'
          }));
        }

        const bodyChildren = [
          el('p', { text: p.description }),
          el('ul', { className: 'chips' }, (p.chips || []).map(c => el('li', { text: c }))),
          actionNodes.length ? el('div', { className: 'p-actions' }, actionNodes) : null
        ];

        return el('article', {
          className: `poster ${theme}`,
          'data-tags': tags,
          style: `--i: ${idx}`
        }, [
          el('div', { className: 'p-head' }, headChildren),
          el('div', { className: 'p-body' }, bodyChildren)
        ]);
      }));
    }

    const moreTitle = workSection.querySelector('.more-title');
    if (moreTitle && data.work.moreHeading) moreTitle.textContent = data.work.moreHeading;
    const moreList = workSection.querySelector('.more');
    if (moreList && Array.isArray(data.work.more)) {
      moreList.replaceChildren(...data.work.more.map(m => {
        const tags = Array.isArray(m.tags) ? m.tags.join(' ') : '';
        const titleEl = m.url
          ? el('h4', {}, [el('a', { href: safeHref(m.url), target: '_blank', rel: 'noopener', text: m.title })])
          : el('h4', { text: m.title });
        const links = [];
        if (m.repoUrl) {
          links.push(el('a', {
            href: safeHref(m.repoUrl),
            target: '_blank',
            rel: 'noopener',
            text: 'GitHub'
          }));
        }
        const cs = m.caseStudy || {};
        if (cs.challenge || cs.solution || cs.impact || m.image) {
          links.push(el('button', {
            type: 'button',
            className: 'more-link-btn',
            text: 'Case study',
            onClick: () => openCaseStudy(m)
          }));
        }
        return el('li', { 'data-tags': tags }, [
          titleEl,
          el('p', { text: m.description }),
          el('div', { className: 'more-meta' }, [
            el('span', { text: m.stack }),
            links.length ? el('div', { className: 'more-links' }, links) : null
          ])
        ]);
      }));
    }
    applyWorkFilters();
  }

  if (data.github) {
    loadGitHubFeed(data.github);
  }

  if (data.experience) {
    const expSec = document.getElementById('experience');
    if (expSec) {
      const h2 = expSec.querySelector('.sec-head h2');
      if (h2 && data.experience.heading) h2.textContent = data.experience.heading;
      const jobs = expSec.querySelector('.jobs');
      if (jobs && Array.isArray(data.experience.items)) {
        jobs.replaceChildren(...data.experience.items.map(job =>
          el('li', {}, [
            el('time', { text: job.period }),
            el('div', {}, [
              el('h3', { text: job.role }),
              el('p', { className: 'org', text: job.org }),
              el('p', { text: job.summary })
            ])
          ])
        ));
      }
    }
  }

  if (data.skills) {
    const skillsSec = document.getElementById('skills');
    if (skillsSec) {
      const h2 = skillsSec.querySelector('.sec-head h2');
      if (h2 && data.skills.heading) h2.textContent = data.skills.heading;
      const grid = skillsSec.querySelector('.skill-grid');
      if (grid && Array.isArray(data.skills.categories)) {
        grid.replaceChildren(...data.skills.categories.map(cat =>
          el('div', { className: 'skill' }, [
            el('h3', { text: cat.name }),
            el('ul', { className: 'chips' }, (cat.items || []).map(item => el('li', { text: item })))
          ])
        ));
      }
    }
  }

  if (data.learning) {
    const learn = document.querySelector('.learn');
    if (learn) {
      const awardsH2 = learn.querySelector('div > h2');
      if (awardsH2 && data.learning.awardsHeading) awardsH2.textContent = data.learning.awardsHeading;
      const awards = learn.querySelector('.awards');
      if (awards && Array.isArray(data.learning.awards)) {
        awards.replaceChildren(...data.learning.awards.map(a =>
          el('li', {}, [el('strong', { text: a.title }), el('span', { text: a.issuer })])
        ));
      }
      const aside = learn.querySelector('aside');
      if (aside) {
        aside.replaceChildren(
          el('h2', { text: data.learning.educationHeading || 'Education' }),
          el('p', { className: 'deg', text: data.learning.educationDegree || '' }),
          el('p', { text: data.learning.educationDetails || '' }),
          el('h2', { text: data.learning.languagesHeading || 'Languages I speak' }),
          el('p', { text: data.learning.languagesDetails || '' })
        );
      }
    }
  }

  const testSec = document.getElementById('testimonials-section');
  const testGrid = document.getElementById('testimonials-grid');
  if (testSec && testGrid) {
    const items = Array.isArray(data.testimonials?.items) ? data.testimonials.items : [];
    if (items.length) {
      const h2 = testSec.querySelector('h2');
      if (h2 && data.testimonials?.heading) h2.textContent = data.testimonials.heading;
      testGrid.replaceChildren(...items.map(t =>
        el('article', { className: 'quote-card' }, [
          el('blockquote', { text: `“${t.quote || ''}”` }),
          el('footer', {}, [
            el('strong', { text: t.author || '' }),
            el('span', { text: [t.role, t.project].filter(Boolean).join(' · ') })
          ])
        ])
      ));
      testSec.hidden = false;
    } else {
      testSec.hidden = true;
    }
  }

  if (data.contact) {
    const contact = document.getElementById('contact');
    if (contact) {
      const h2 = contact.querySelector('h2');
      if (h2 && data.contact.heading) h2.textContent = data.contact.heading;
      const sub = contact.querySelector('.contact-sub');
      if (sub && data.contact.subtitle) sub.textContent = data.contact.subtitle;
      const mail = contact.querySelector('.mail');
      if (mail && data.contact.email) {
        activeContactEmail = data.contact.email;
        mail.setAttribute('href', `mailto:${data.contact.email}`);
        const [user, domain] = data.contact.email.split('@');
        if (domain) {
          mail.replaceChildren(
            document.createTextNode(user),
            el('wbr'),
            document.createTextNode(`@${domain}`)
          );
        } else {
          mail.textContent = data.contact.email;
        }
      }
      const actions = contact.querySelector('.actions');
      if (actions && copy) {
        if (data.contact.email) copy.dataset.mail = data.contact.email;
        if (data.contact.copyButtonLabel) {
          copy.dataset.label = data.contact.copyButtonLabel;
          copy.textContent = data.contact.copyButtonLabel;
        }
        const socialLinks = (data.contact.links || []).map(l =>
          el('a', {
            className: 'btn',
            href: safeHref(l.url),
            target: '_blank',
            rel: 'noopener',
            text: l.label
          })
        );
        actions.replaceChildren(copy, ...socialLinks);
      }
      if (contactForm) {
        const formCfg = data.contact.form || {};
        contactForm.hidden = formCfg.enabled === false;
        contactFormEndpoint = (formCfg.endpoint || '').trim();
        const fHead = document.getElementById('contact-form-heading');
        if (fHead && formCfg.heading) fHead.textContent = formCfg.heading;
        if (contactSubmit && formCfg.submitLabel) contactSubmit.textContent = formCfg.submitLabel;
      }
    }
  }

  if (data.footer) {
    const footer = document.querySelector('body > footer');
    if (footer) {
      const p = footer.querySelector('p');
      if (p && data.footer.copyright) p.textContent = data.footer.copyright;
      const a = footer.querySelector('a');
      if (a && data.footer.topLabel) a.textContent = data.footer.topLabel;
    }
  }

  bindReveals();
};

const loadPortfolio = async () => {
  const params = new URLSearchParams(window.location.search);
  if (params.get('preview') === 'draft') {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) {
        renderPortfolio(JSON.parse(raw));
        return;
      }
    } catch {}
  }

  try {
    const res = await fetch('data/portfolio.json', { cache: 'no-cache' });
    if (res.ok) {
      const data = await res.json();
      renderPortfolio(data);
    }
  } catch {
    // Keep static HTML fallback when opened directly via file://
  }
};

loadPortfolio();
