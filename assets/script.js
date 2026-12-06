const DRAFT_KEY = 'portfolio_admin_draft_v1';

const el = (tag, attrs = {}, children = []) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null) continue;
    if (k === 'className') node.className = v;
    else if (k === 'text') node.textContent = v;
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
  hero.addEventListener('pointermove', e => { x = e.clientX; y = e.clientY; queue(); });
  hero.addEventListener('pointerleave', () => { x = y = -999; queue(); });
}

// Project filter (delegated so dynamically rendered projects filter cleanly)
const workSection = document.getElementById('work');
workSection.addEventListener('click', e => {
  const btn = e.target.closest('.filters button');
  if (!btn) return;
  const f = btn.dataset.f;
  workSection.querySelectorAll('.filters button').forEach(b => b.setAttribute('aria-pressed', b === btn));
  let count = 0;
  workSection.querySelectorAll('[data-tags]').forEach(node => {
    node.hidden = f !== 'all' && !node.dataset.tags.split(' ').includes(f);
    if (!node.hidden) count++;
  });
  workSection.querySelector('.posters')?.classList.toggle('filtered', f !== 'all');
  const status = document.getElementById('status');
  if (status) status.textContent = `${count} projects shown`;
});

// Copy email
const copy = document.getElementById('copy');
copy.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(copy.dataset.mail); copy.textContent = 'Email copied'; }
  catch { copy.textContent = 'Select the address above to copy'; }
  setTimeout(() => copy.textContent = copy.dataset.label || 'Copy email', 2500);
});

// Navbar scroll state, active section & mobile drawer
const navWrap = document.querySelector('.nav-wrap');
const siteNav = document.getElementById('site-nav');
const navToggle = document.querySelector('.nav-toggle');

const setMenu = open => {
  siteNav.classList.toggle('open', open);
  navToggle.setAttribute('aria-expanded', open);
  navToggle.textContent = open ? 'Close' : 'Menu';
};

navToggle.addEventListener('click', () => setMenu(!siteNav.classList.contains('open')));
siteNav.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });
document.addEventListener('click', e => {
  if (siteNav.classList.contains('open') && !navWrap.contains(e.target)) setMenu(false);
});

const onScroll = () => navWrap.classList.toggle('scrolled', window.scrollY > 16);
onScroll();
window.addEventListener('scroll', onScroll, { passive: true });

let spyObserver = null;
const bindScrollSpy = () => {
  if (!('IntersectionObserver' in window)) return;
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

// Hydrate portfolio from data/portfolio.json (or draft preview)
const renderPortfolio = data => {
  if (!data || typeof data !== 'object') return;

  if (data.seo) {
    if (data.seo.title) document.title = data.seo.title;
    const desc = document.querySelector('meta[name="description"]');
    if (desc && data.seo.description) desc.setAttribute('content', data.seo.description);
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle && data.seo.ogTitle) ogTitle.setAttribute('content', data.seo.ogTitle);
    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc && data.seo.ogDescription) ogDesc.setAttribute('content', data.seo.ogDescription);
  }

  if (data.nav) {
    const logo = document.querySelector('.logo');
    if (logo && data.nav.brand) logo.textContent = data.nav.brand;
    if (Array.isArray(data.nav.links)) {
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

  if (data.work) {
    const head = workSection.querySelector('.sec-head h2');
    if (head && data.work.heading) head.textContent = data.work.heading;
    const filters = workSection.querySelector('.filters');
    if (filters && Array.isArray(data.work.filters)) {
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
        const bodyChildren = [
          el('p', { text: p.description }),
          el('ul', { className: 'chips' }, (p.chips || []).map(c => el('li', { text: c })))
        ];
        if (p.linkUrl && p.linkLabel) {
          bodyChildren.push(el('a', {
            className: 'go',
            href: safeHref(p.linkUrl),
            target: '_blank',
            rel: 'noopener',
            text: p.linkLabel
          }));
        }
        return el('article', {
          className: `poster ${theme}`,
          'data-tags': tags,
          style: `--i: ${idx}`
        }, [
          el('div', { className: 'p-head' }, [
            el('h3', { text: p.title }),
            el('p', { className: 'kind', text: p.kind })
          ]),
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
        return el('li', { 'data-tags': tags }, [
          titleEl,
          el('p', { text: m.description }),
          el('span', { text: m.stack })
        ]);
      }));
    }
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

  if (data.contact) {
    const contact = document.getElementById('contact');
    if (contact) {
      const h2 = contact.querySelector('h2');
      if (h2 && data.contact.heading) h2.textContent = data.contact.heading;
      const sub = contact.querySelector('p');
      if (sub && data.contact.subtitle) sub.textContent = data.contact.subtitle;
      const mail = contact.querySelector('.mail');
      if (mail && data.contact.email) {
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
      if (actions) {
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
    }
  }

  if (data.footer) {
    const footer = document.querySelector('footer');
    if (footer) {
      const p = footer.querySelector('p');
      if (p && data.footer.copyright) p.textContent = data.footer.copyright;
      const a = footer.querySelector('a');
      if (a && data.footer.topLabel) a.textContent = data.footer.topLabel;
    }
  }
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
