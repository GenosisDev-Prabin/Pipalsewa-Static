import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

// ---- Helpers ----

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeAssetPath(src = '', prefix = '') {
  const trimmed = String(src).trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('data:')) {
    return trimmed;
  }
  const clean = trimmed.replace(/^\/+/, '');
  return `${prefix}${clean}`;
}

function linkAttrs(url = '') {
  const trimmed = String(url).trim();
  if (/^https?:\/\//i.test(trimmed)) {
    return ' target="_blank" rel="noopener noreferrer"';
  }
  return '';
}

function parseFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { data: {}, body: raw };
  const data = {};
  for (const line of match[1].split(/\r?\n/)) {
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    let val = line.slice(idx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    data[key] = val;
  }
  return { data, body: match[2].trim() };
}

function renderInlineMarkdown(text) {
  // Escape HTML first, then convert inline markdown safely
  let out = escapeHtml(text);
  // Links: [label](url)
  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) => {
    const safeUrl = url.replace(/&amp;/g, '&').trim();
    const isValid = /^(https?:|mailto:|tel:|#|\/)/i.test(safeUrl);
    if (!isValid) return label;
    return `<a href="${escapeHtml(safeUrl)}"${linkAttrs(safeUrl)}>${label}</a>`;
  });
  // Bold: **text**
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  // Italic: *text*
  out = out.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, '$1<em>$2</em>');
  return out;
}

function renderPrivacyBlocks(markdown) {
  const lines = markdown.split(/\r?\n/);
  const blocks = [];
  let current = { heading: '', lines: [] };

  for (const line of lines) {
    const h2 = line.match(/^##\s+(.+)$/);
    if (h2) {
      if (current.heading || current.lines.length > 0) {
        blocks.push(current);
      }
      current = { heading: h2[1].trim(), lines: [] };
    } else {
      current.lines.push(line);
    }
  }
  if (current.heading || current.lines.length > 0) {
    blocks.push(current);
  }

  return blocks
    .map((block) => {
      const htmlParts = [];
      if (block.heading) {
        htmlParts.push(`        <h2 class="privacy-subtitle">${renderInlineMarkdown(block.heading)}</h2>`);
      }

      let inList = false;
      let paraLines = [];

      const flushPara = () => {
        if (paraLines.length > 0) {
          htmlParts.push(`        <p class="privacy-p">${renderInlineMarkdown(paraLines.join(' '))}</p>`);
          paraLines = [];
        }
      };

      const flushList = () => {
        if (inList) {
          htmlParts.push(`        </ul>`);
          inList = false;
        }
      };

      for (const rawLine of block.lines) {
        const line = rawLine.trim();
        if (!line) {
          flushPara();
          flushList();
          continue;
        }

        const h3 = line.match(/^###\s+(.+)$/);
        if (h3) {
          flushPara();
          flushList();
          htmlParts.push(`        <h3 class="privacy-subtitle" style="font-size:1.15rem;">${renderInlineMarkdown(h3[1].trim())}</h3>`);
          continue;
        }

        const li = line.match(/^[-*]\s+(.+)$/);
        if (li) {
          flushPara();
          if (!inList) {
            htmlParts.push(`        <ul class="privacy-p" style="margin-left: 20px; list-style-type: disc;">`);
            inList = true;
          }
          htmlParts.push(`          <li>${renderInlineMarkdown(li[1].trim())}</li>`);
          continue;
        }

        flushList();
        paraLines.push(line);
      }

      flushPara();
      flushList();

      return `      <div class="privacy-block">\n${htmlParts.join('\n')}\n      </div>`;
    })
    .join('\n\n');
}

// ---- Icon Libraries ----

const CARE_ICONS = {
  stethoscope: '<svg width="22" height="22" viewBox="0 0 22 22" fill="none"><path d="M5 3v7a6 6 0 0012 0V6" stroke="#FBF7EE" stroke-width="1.4" stroke-linecap="round"/><circle cx="17" cy="4.5" r="2" stroke="#FBF7EE" stroke-width="1.3"/></svg>',
  home: '<svg width="22" height="22" viewBox="0 0 22 22" fill="none"><path d="M4 11l7-7 7 7M6 10v8h10v-8" stroke="#FBF7EE" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  phone: '<svg width="22" height="22" viewBox="0 0 22 22" fill="none"><path d="M6 4a10 10 0 0110 10c1.6 0 3-1 3-1l-1 4-3.5-.5A12 12 0 016 4z" stroke="#FBF7EE" stroke-width="1.3" stroke-linejoin="round"/></svg>',
  eye: '<svg width="22" height="22" viewBox="0 0 22 22" fill="none"><path d="M2 11s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z" stroke="#FBF7EE" stroke-width="1.3"/><circle cx="11" cy="11" r="2.6" stroke="#FBF7EE" stroke-width="1.3"/></svg>',
  heart: '<svg width="22" height="22" viewBox="0 0 22 22" fill="none"><path d="M11 18.5s-7-4.3-7-9.8A4.2 4.2 0 0111 6a4.2 4.2 0 017 2.7c0 5.5-7 9.8-7 9.8z" stroke="#FBF7EE" stroke-width="1.4" stroke-linejoin="round"/></svg>',
  shield: '<svg width="22" height="22" viewBox="0 0 22 22" fill="none"><path d="M11 2.5l7 2.8v5.2c0 4.6-3 7.9-7 8.9-4-1-7-4.3-7-8.9V5.3l7-2.8z" stroke="#FBF7EE" stroke-width="1.4" stroke-linejoin="round"/></svg>',
};

const CONV_ICONS = {
  car: '<svg width="26" height="26" viewBox="0 0 26 26" fill="none"><path d="M4 15l2-6a2 2 0 012-1.4h10a2 2 0 012 1.4l2 6M4 15h18M6 18a1.6 1.6 0 100-3.2A1.6 1.6 0 006 18zM20 18a1.6 1.6 0 100-3.2A1.6 1.6 0 0020 18z" stroke="#E8A63D" stroke-width="1.3" stroke-linejoin="round"/></svg>',
  escort: '<svg width="26" height="26" viewBox="0 0 26 26" fill="none"><circle cx="9" cy="8" r="3" stroke="#E8A63D" stroke-width="1.3"/><circle cx="18" cy="9" r="2.4" stroke="#E8A63D" stroke-width="1.3"/><path d="M3 20c1-4 4-6 6-6s5 2 6 6M14 20c.6-3 2.6-5 5-5.4" stroke="#E8A63D" stroke-width="1.3" stroke-linecap="round"/></svg>',
  clock: '<svg width="26" height="26" viewBox="0 0 26 26" fill="none"><circle cx="13" cy="13" r="9.4" stroke="#E8A63D" stroke-width="1.3"/><path d="M13 7v6l4 3" stroke="#E8A63D" stroke-width="1.3" stroke-linecap="round"/></svg>',
  headset: '<svg width="26" height="26" viewBox="0 0 26 26" fill="none"><path d="M5 12a8 8 0 0116 0v4a2 2 0 01-2 2h-1v-6h3M5 16v-4h3v6H6a2 2 0 01-2-2z" stroke="#E8A63D" stroke-width="1.3" stroke-linejoin="round"/></svg>',
  doctor: '<svg width="26" height="26" viewBox="0 0 26 26" fill="none"><circle cx="13" cy="8" r="4" stroke="#E8A63D" stroke-width="1.3"/><path d="M5 21c1.5-5 4.5-7 8-7s6.5 2 8 7" stroke="#E8A63D" stroke-width="1.3" stroke-linecap="round"/></svg>',
  shield: '<svg width="26" height="26" viewBox="0 0 26 26" fill="none"><path d="M13 3l8 3.2v6c0 5.3-3.5 9.1-8 10.3-4.5-1.2-8-5-8-10.3v-6L13 3z" stroke="#E8A63D" stroke-width="1.3" stroke-linejoin="round"/></svg>',
};

const MEMBERSHIP_ICONS = {
  card: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none"><rect x="3" y="6" width="18" height="12" rx="2" stroke="#153B2C" stroke-width="1.4"/><path d="M3 10h18" stroke="#153B2C" stroke-width="1.4"/></svg>',
  wellness: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="7" r="3.4" stroke="#153B2C" stroke-width="1.4"/><path d="M5 20c1.6-5 4.6-7 7-7s5.4 2 7 7" stroke="#153B2C" stroke-width="1.4" stroke-linecap="round"/></svg>',
  nursing: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M4 11l8-7 8 7M6 10v9h12v-9" stroke="#153B2C" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  discount: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M20 12l-8 8-8-8 8-8 8 8z" stroke="#153B2C" stroke-width="1.4" stroke-linejoin="round"/><text x="12" y="15.5" font-family="JetBrains Mono" font-size="8" fill="#153B2C" text-anchor="middle">%</text></svg>',
  family: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none"><circle cx="8" cy="9" r="2.6" stroke="#153B2C" stroke-width="1.3"/><circle cx="16" cy="9" r="2.6" stroke="#153B2C" stroke-width="1.3"/><path d="M2.5 19c1-4 3.4-5.6 5.5-5.6s4.5 1.6 5.5 5.6M10.5 19c1-4 3.4-5.6 5.5-5.6s4.5 1.6 5.5 5.6" stroke="#153B2C" stroke-width="1.3" stroke-linecap="round"/></svg>',
  hotline: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z" stroke="#153B2C" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  report: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6z" stroke="#153B2C" stroke-width="1.4" stroke-linejoin="round"/><path d="M14 2v6h6M9 13h6M9 17h4" stroke="#153B2C" stroke-width="1.4" stroke-linecap="round"/></svg>',
  transport: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M4 14l2-6a2 2 0 012-1.3h8a2 2 0 012 1.3l2 6M3 14h18v4a1 1 0 01-1 1h-1a2 2 0 01-4 0H9a2 2 0 01-4 0H4a1 1 0 01-1-1v-4z" stroke="#153B2C" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="7" cy="18" r="1.5" stroke="#153B2C" stroke-width="1.4"/><circle cx="17" cy="18" r="1.5" stroke="#153B2C" stroke-width="1.4"/></svg>',
  calendar: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none"><rect x="3" y="4" width="18" height="17" rx="2" stroke="#153B2C" stroke-width="1.4"/><path d="M3 9h18M8 2v4M16 2v4M12 12v6M9 15h6" stroke="#153B2C" stroke-width="1.4" stroke-linecap="round"/></svg>',
  video: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none"><rect x="2" y="4" width="15" height="13" rx="2" stroke="#153B2C" stroke-width="1.4"/><path d="M17 9l5-3v12l-5-3V9z" stroke="#153B2C" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M6 10.5h7M6 14.5h4" stroke="#153B2C" stroke-width="1.4" stroke-linecap="round"/></svg>',
  coordinator: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="7" r="4" stroke="#153B2C" stroke-width="1.4"/><path d="M4 21v-2a5 5 0 015-5h6a5 5 0 015 5v2" stroke="#153B2C" stroke-width="1.4" stroke-linecap="round"/><path d="M12 11v4M10 13h4" stroke="#153B2C" stroke-width="1.2" stroke-linecap="round"/></svg>',
  sos: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="#153B2C" stroke-width="1.4"/><path d="M12 7v6M12 16.5v.5" stroke="#153B2C" stroke-width="1.8" stroke-linecap="round"/></svg>',
  ambulance: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M3 8h11v9H3V8zM14 11h4l3 3v3h-7v-6z" stroke="#153B2C" stroke-width="1.4" stroke-linejoin="round"/><path d="M7 11v3M5.5 12.5h3" stroke="#153B2C" stroke-width="1.3" stroke-linecap="round"/><circle cx="6.5" cy="17.5" r="1.5" stroke="#153B2C" stroke-width="1.4"/><circle cx="17.5" cy="17.5" r="1.5" stroke="#153B2C" stroke-width="1.4"/></svg>',
  mobile: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none"><rect x="6" y="2" width="12" height="20" rx="3" stroke="#153B2C" stroke-width="1.4"/><path d="M10 5h4M12 18h.01" stroke="#153B2C" stroke-width="1.5" stroke-linecap="round"/><path d="M9 11l2 2 4-4" stroke="#153B2C" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  smile: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="#153B2C" stroke-width="1.4"/><path d="M8 14.5c1.2 1.5 2.5 2 4 2s2.8-.5 4-2" stroke="#153B2C" stroke-width="1.4" stroke-linecap="round"/><circle cx="9" cy="9.5" r="1" fill="#153B2C"/><circle cx="15" cy="9.5" r="1" fill="#153B2C"/></svg>',
};

const LEAF_DIVIDER = `<div class="leaf-divider">
  <svg viewBox="0 0 120 24" fill="none"><path d="M2 12h44M74 12h44" stroke="currentColor" stroke-width="1"/><path d="M60 4c-8 4-12 9-12 14a12 12 0 0024 0c0-5-4-10-12-14z" fill="currentColor" opacity="0.85"/></svg>
</div>`;

// ---- Shared Layout Parts ----

function renderHeader(site, { isHome = true, prefix = '' } = {}) {
  const homeHref = isHome ? '#' : `${prefix}index.html`;
  const anchorPrefix = isHome ? '' : `${prefix}index.html`;
  const logoSrc = normalizeAssetPath(site.logo, prefix);
  return `<header class="site" id="nav">
  <div class="nav">
    <a href="${homeHref}" class="brand">
      <img src="${escapeHtml(logoSrc)}" alt="${escapeHtml(site.siteName)}"/>
      <div class="brand-name">${escapeHtml(site.siteName)}<span>${escapeHtml(site.tagline)}</span></div>
    </a>
    <nav class="nav-links">
      <a href="${anchorPrefix}#why">Why us</a>
      <a href="${anchorPrefix}#care">Care</a>
      <a href="${anchorPrefix}#convenience">Convenience</a>
      <a href="${anchorPrefix}#app">App</a>
      <a href="${anchorPrefix}#membership">Membership</a>
      <a href="${anchorPrefix}#contact">Contact</a>
    </nav>
    <a href="${escapeHtml(site.navCtaUrl)}" class="btn btn-primary"${linkAttrs(site.navCtaUrl)}>${escapeHtml(site.navCtaLabel)}</a>
    <button class="burger" id="burger" aria-label="Menu">
      <span></span><span></span><span></span>
    </button>
  </div>
</header>

<div class="mob-menu" id="mob-menu">
  <a href="${homeHref}" onclick="closeMenu()">Home</a>
  <a href="${anchorPrefix}#why" onclick="closeMenu()">Why us</a>
  <a href="${anchorPrefix}#care" onclick="closeMenu()">Care</a>
  <a href="${anchorPrefix}#convenience" onclick="closeMenu()">Convenience</a>
  <a href="${anchorPrefix}#app" onclick="closeMenu()">App</a>
  <a href="${anchorPrefix}#membership" onclick="closeMenu()">Membership</a>
  <a href="${anchorPrefix}#contact" onclick="closeMenu()">Contact</a>
</div>`;
}

function renderFooter(site, { isHome = true, prefix = '' } = {}) {
  const homeHref = isHome ? '#' : `${prefix}index.html`;
  const anchorPrefix = isHome ? '' : `${prefix}index.html`;
  const logoSrc = normalizeAssetPath(site.logo, prefix);
  return `<footer>
  <div class="wrap ft">
    <div class="fb">
      <img src="${escapeHtml(logoSrc)}" alt="${escapeHtml(site.siteName)}"/>
      <h4>${escapeHtml(site.siteName)}</h4>
      <p>${escapeHtml(site.footer.description)}</p>
    </div>
    <div class="fl">
      <h5>Navigation</h5>
      <ul>
        <li><a href="${homeHref}">Home</a></li>
        <li><a href="${anchorPrefix}#why">Why us</a></li>
        <li><a href="${anchorPrefix}#care">Care</a></li>
        <li><a href="${anchorPrefix}#convenience">Convenience</a></li>
        <li><a href="${anchorPrefix}#app">App</a></li>
        <li><a href="${anchorPrefix}#membership">Membership</a></li>
      </ul>
    </div>
    <div class="fl">
      <h5>Legal</h5>
      <ul>
        <li><a href="${prefix}privacy.html">Privacy Policy</a></li>
      </ul>
    </div>
    <div class="fl">
      <h5>Contact</h5>
      <ul>
        <li><a href="${escapeHtml(site.contact.phoneHref)}">${escapeHtml(site.contact.phone)}</a></li>
        <li><a href="mailto:${escapeHtml(site.contact.email)}">${escapeHtml(site.contact.email)}</a></li>
        <li><a>${escapeHtml(site.contact.location)}</a></li>
      </ul>
    </div>
  </div>
  <div class="fb-bottom">
    <p class="fc">${escapeHtml(site.footer.copyrightPrefix)} <a href="${escapeHtml(site.contact.managedByUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(site.contact.managedByName)}</a>, ${escapeHtml(site.contact.managedByLocation)}</p>
  </div>
</footer>`;
}

// ---- Page Renderers ----

function renderHomePage(site, home) {
  const logoSrc = normalizeAssetPath(site.logo);
  const heroImg = normalizeAssetPath(home.hero.image);
  const bannerImg = normalizeAssetPath(home.banner.image);
  const appImg = normalizeAssetPath(home.app.image);
  const missionImg = normalizeAssetPath(home.mission.image);

  const whyParagraphs = (home.why.paragraphs || [])
    .map((p) => `          <p>${escapeHtml(p)}</p>`)
    .join('\n');

  const checklistItems = (home.why.checklist || [])
    .map((item, idx, arr) => {
      const style = idx === arr.length - 1 ? ' style="border-bottom:none;"' : '';
      return `        <li${style}><svg width="18" height="18" viewBox="0 0 18 18" fill="none"><circle cx="9" cy="9" r="8.3" stroke="#255C42"/><path d="M5.5 9.2l2.4 2.4 4.6-5.2" stroke="#255C42" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>${escapeHtml(item)}</li>`;
    })
    .join('\n');

  const careCards = (home.care.cards || [])
    .map((c) => {
      const svg = CARE_ICONS[c.icon] || CARE_ICONS.stethoscope;
      return `      <div class="care-card">
        <div class="icon">${svg}</div>
        <h3>${escapeHtml(c.title)}</h3>
        <p>${escapeHtml(c.description)}</p>
      </div>`;
    })
    .join('\n');

  const convItems = (home.convenience.items || [])
    .map((item) => {
      const svg = CONV_ICONS[item.icon] || CONV_ICONS.shield;
      return `      <div class="conv-item">
        <div class="icon">${svg}</div>
        <h3>${escapeHtml(item.title)}</h3>
        <p>${escapeHtml(item.description)}</p>
      </div>`;
    })
    .join('\n');

  const appFeatures = (home.app.features || [])
    .map(
      (f) =>
        `        <li><svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 8.5l3 3 7-8" stroke="#255C42" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>${escapeHtml(f)}</li>`
    )
    .join('\n');

  const sosItems = (home.app.sosItems || [])
    .map(
      (s) =>
        `          <li><svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M2.5 7.2l2.6 2.6L11.5 3" stroke="#7C3333" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>${escapeHtml(s)}</li>`
    )
    .join('\n');

  const sosBadges = (home.app.sosBadges || [])
    .map((b) => `<span>${escapeHtml(b)}</span>`)
    .join('');

  const membershipItems = (home.membership.items || [])
    .map((item) => {
      const svg = MEMBERSHIP_ICONS[item.icon] || MEMBERSHIP_ICONS.card;
      return `      <div class="more-item">
        <div class="icon">${svg}</div>
        <h3>${escapeHtml(item.title)}</h3>
        <p>${escapeHtml(item.description)}</p>
      </div>`;
    })
    .join('\n');

  const missionPoints = (home.mission.points || [])
    .map(
      (pt) =>
        `        <div class="mitem"><div class="mcheck">✓</div><span>${escapeHtml(pt)}</span></div>`
    )
    .join('\n');

  const socialLinks = (site.contact.socials || [])
    .map(
      (s) =>
        `        <a href="${escapeHtml(s.url)}" class="soc" aria-label="${escapeHtml(s.name || s.label)}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.label)}</a>`
    )
    .join('\n');

  const closingStrip = (home.closing.strip || [])
    .map(
      (s) =>
        `      <div><strong>${escapeHtml(s.label)}</strong>${escapeHtml(s.value)}</div>`
    )
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1.0"/>
<title>${escapeHtml(site.seo.title)}</title>
<meta name="description" content="${escapeHtml(site.seo.description)}"/>
<meta name="keywords" content="${escapeHtml(site.seo.keywords)}"/>
<meta name="author" content="${escapeHtml(site.seo.author)}"/>
<meta property="og:title" content="${escapeHtml(site.seo.ogTitle)}"/>
<meta property="og:description" content="${escapeHtml(site.seo.ogDescription)}"/>
<meta property="og:type" content="website"/>
<meta property="og:url" content="${escapeHtml(site.seo.canonicalUrl)}"/>
<meta property="og:image" content="${escapeHtml(site.seo.ogImage)}"/>
<meta property="og:site_name" content="${escapeHtml(site.siteName)}"/>
<meta name="twitter:card" content="summary_large_image"/>
<meta name="twitter:title" content="${escapeHtml(site.seo.ogTitle)}"/>
<meta name="twitter:description" content="${escapeHtml(site.seo.ogDescription)}"/>
<meta name="twitter:image" content="${escapeHtml(site.seo.ogImage)}"/>
<link rel="canonical" href="${escapeHtml(site.seo.canonicalUrl)}"/>
<link rel="preconnect" href="https://fonts.googleapis.com"/>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin/>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,300;9..144,400;9..144,500;9..144,600;9..144,700&family=Work+Sans:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet"/>
<link rel="icon" type="image/png" href="${escapeHtml(logoSrc)}"/>
<link rel="stylesheet" href="style.css"/>
<script defer data-domain="pipalsewa.com" src="https://plausible.io/js/script.js"></script>
</head>
<body>

${renderHeader(site, { isHome: true })}

<!-- ============ HERO ============ -->
<section class="hero">
  <div class="wrap hero-grid">
    <div>
      <div class="eyebrow">${escapeHtml(home.hero.eyebrow)}</div>
      <h1>${escapeHtml(home.hero.headingStart)} <em>${escapeHtml(home.hero.headingHighlight)}</em></h1>
      <p class="lede">${escapeHtml(home.hero.lede)}</p>
      <div class="hero-ctas">
        <a href="${escapeHtml(home.hero.primaryCtaUrl)}" class="btn btn-primary"${linkAttrs(home.hero.primaryCtaUrl)}>${escapeHtml(home.hero.primaryCtaLabel)}</a>
        <a href="${escapeHtml(home.hero.secondaryCtaUrl)}" class="btn btn-outline"${linkAttrs(home.hero.secondaryCtaUrl)}>${escapeHtml(home.hero.secondaryCtaLabel)}</a>
      </div>
    </div>

    <div class="hero-right">
      <img class="hero-logo-img" src="${escapeHtml(heroImg)}" alt="${escapeHtml(home.hero.imageAlt)}"/>
    </div>
  </div>
</section>

<!-- ============ SITE SHOWCASE BANNER ============ -->
<div class="site-banner">
  <img src="${escapeHtml(bannerImg)}" alt="${escapeHtml(home.banner.imageAlt)}" class="site-banner-img"/>
</div>

${LEAF_DIVIDER}

<!-- ============ WHY CHOOSE ============ -->
<section class="why" id="why">
  <div class="wrap">
    <div class="why-grid">
      <div>
        <div class="eyebrow">${escapeHtml(home.why.eyebrow)}</div>
        <h2>${escapeHtml(home.why.heading)}</h2>
        <div class="why-copy" style="margin-top:20px;">
${whyParagraphs}
        </div>
        <div class="quote-band">
          <p>${escapeHtml(home.why.quote)}</p>
          <cite>${escapeHtml(home.why.quoteAuthor)}</cite>
        </div>
      </div>

      <ul class="checklist">
${checklistItems}
      </ul>
    </div>
  </div>
</section>

${LEAF_DIVIDER}

<!-- ============ CARE / SERVICES ============ -->
<section class="care" id="services">
  <span id="care"></span>
  <div class="wrap">
    <div class="section-head">
      <div class="eyebrow">${escapeHtml(home.care.eyebrow)}</div>
      <h2>${escapeHtml(home.care.heading)}</h2>
      <p>${escapeHtml(home.care.subtitle)}</p>
    </div>
    <div class="card-grid">
${careCards}
    </div>
  </div>
</section>

<!-- ============ CONVENIENCE ============ -->
<section class="convenience" id="convenience">
  <div class="wrap">
    <div class="section-head">
      <div class="eyebrow">${escapeHtml(home.convenience.eyebrow)}</div>
      <h2>${escapeHtml(home.convenience.heading)}</h2>
      <p>${escapeHtml(home.convenience.subtitle)}</p>
    </div>
    <div class="conv-list">
${convItems}
      <div class="conv-item" style="display:flex; align-items:center; justify-content:center;">
        <p style="font-family:'Fraunces',serif; font-style:italic; color:var(--marigold); font-size:17px; text-align:center;">${escapeHtml(home.convenience.tagline)}</p>
      </div>
    </div>
  </div>
</section>

<!-- ============ APP SECTION ============ -->
<section class="appstore" id="app">
  <div class="wrap appstore-inner">
    <div class="app-copy">
      <div class="eyebrow">${escapeHtml(home.app.eyebrow)}</div>
      <h2 class="sec-title">${escapeHtml(home.app.heading)}</h2>
      <p class="sec-body">${escapeHtml(home.app.description)}</p>

      <ul class="feature-list">
${appFeatures}
      </ul>

      <div class="sos-card">
        <h4><svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M7 1L2 3.5v3.8C2 10.6 4.2 12.7 7 13c2.8-.3 5-2.4 5-5.7V3.5L7 1z" stroke="#7C3333" stroke-width="1.2"/></svg>${escapeHtml(home.app.sosTitle)}</h4>
        <ul>
${sosItems}
        </ul>
        <div class="sos-badges">
          ${sosBadges}
        </div>
      </div>

      <div class="store-btns">
        <a href="${escapeHtml(home.app.appStoreUrl)}" class="store-btn" aria-label="Download Pipal Sewa on the App Store" target="_blank" rel="noopener noreferrer">
          <div class="store-btn-icon" aria-hidden="true">
            <svg viewBox="0 0 384 512" fill="currentColor">
              <path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.5 41.2-.8 80-86.8 100.8-143.6-35.8-16.7-59.6-51.1-59.9-67.2zM270.4 82.5c21.2-25.5 35.5-60.8 31.6-96.5-30.8 1.4-67.5 21.2-89.6 46.8-18.5 21-34.5 56.6-30 91.5 34.6 2.6 66.8-16.3 88-41.8z"/>
            </svg>
          </div>
          <div class="store-btn-text">
            <span class="store-btn-soon">Download on the</span>
            <span class="store-btn-name">App Store</span>
            <span class="store-btn-sub">iPhone &amp; iPad</span>
          </div>
        </a>
        <a href="${escapeHtml(home.app.googlePlayUrl)}" class="store-btn" aria-label="Download Pipal Sewa on Google Play" target="_blank" rel="noopener noreferrer">
          <div class="store-btn-icon" aria-hidden="true">
            <svg viewBox="0 0 512 512" fill="currentColor">
              <path d="M68.1 29.6c-7.7 8.4-12.1 21.2-12.1 38.1v376.6c0 16.9 4.4 29.7 12.1 38.1l2.6 2.5L282.1 273.5v-35L70.7 27.1z" fill="#00F076"/>
              <path d="M352.5 344.1l-70.4-70.6v-35l70.5-70.6 1.6.9 83.5 47.5c23.8 13.5 23.8 35.8 0 49.4l-83.5 47.5z" fill="#00D4FF"/>
              <path d="M354.2 343.2l-72.1-72.2L68.1 482.4c12.1 12.8 32 14.4 54.4 1.6z" fill="#FFCE00"/>
              <path d="M354.2 168.8L122.5 28c-22.4-12.8-42.3-11.2-54.4 1.6L282.1 241z" fill="#FF3A44"/>
            </svg>
          </div>
          <div class="store-btn-text">
            <span class="store-btn-soon">GET IT ON</span>
            <span class="store-btn-name">Google Play</span>
            <span class="store-btn-sub">Android</span>
          </div>
        </a>
      </div>

      <p class="notify-caption">${escapeHtml(home.app.footnote)}</p>
    </div>

    <div class="phones">
      <img src="${escapeHtml(appImg)}" alt="${escapeHtml(home.app.imageAlt)}" class="appstore-img"/>
    </div>
  </div>
</section>

${LEAF_DIVIDER}

<!-- ============ MORE THAN HEALTHCARE ============ -->
<section class="more" id="membership">
  <div class="wrap">
    <div class="section-head">
      <div class="eyebrow">${escapeHtml(home.membership.eyebrow)}</div>
      <h2>${escapeHtml(home.membership.heading)} <span class="sec-tagline">${escapeHtml(home.membership.tagline)}</span></h2>
    </div>
    <div class="more-grid">
${membershipItems}
    </div>
  </div>
</section>

${LEAF_DIVIDER}

<!-- ============ OUR MISSION (ABOUT) ============ -->
<section class="mission" id="mission">
  <div class="wrap mission-inner">
    <div>
      <p class="eyebrow">${escapeHtml(home.mission.eyebrow)}</p>
      <h2 class="sec-title">${escapeHtml(home.mission.headingLine1)}<br/>${escapeHtml(home.mission.headingLine2)}</h2>
      <p class="sec-body">${escapeHtml(home.mission.description)}</p>
      <div class="mlist">
${missionPoints}
      </div>
    </div>
    <div>
      <img src="${escapeHtml(missionImg)}" alt="${escapeHtml(home.mission.imageAlt)}" class="mission-img"/>
    </div>
  </div>
</section>

<!-- ============ CONTACT ============ -->
<section class="contact" id="contact">
  <div class="wrap contact-inner">
    <div>
      <p class="eyebrow">${escapeHtml(home.contactSection.eyebrow)}</p>
      <h2 class="sec-title">${escapeHtml(home.contactSection.headingLine1)}<br/>${escapeHtml(home.contactSection.headingLine2)}</h2>
      <p class="sec-body">${escapeHtml(home.contactSection.description)}</p>
      <div class="clist">
        <div class="crow"><div class="crow-icon">📞</div><div class="crow-text"><a href="${escapeHtml(site.contact.phoneHref)}">${escapeHtml(site.contact.phone)}</a></div></div>
        <div class="crow"><div class="crow-icon">✉️</div><div class="crow-text"><a href="mailto:${escapeHtml(site.contact.email)}">${escapeHtml(site.contact.email)}</a></div></div>
        <div class="crow"><div class="crow-icon">📍</div><div class="crow-text">${escapeHtml(site.contact.location)} · Managed by <a href="${escapeHtml(site.contact.managedByUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(site.contact.managedByName)}</a>, ${escapeHtml(site.contact.managedByLocation)}</div></div>
      </div>
      <div class="socials">
${socialLinks}
      </div>
    </div>
    <form class="form-card" id="contact-form" action="${escapeHtml(site.contact.formspreeAction)}" method="POST">
      <h3>${escapeHtml(home.contactSection.formTitle)}</h3>
      <p>${escapeHtml(home.contactSection.formSubtitle)}</p>
      <div class="frow">
        <div class="fg"><label>First Name</label><input type="text" name="firstName" placeholder="Ramesh" required/></div>
        <div class="fg"><label>Last Name</label><input type="text" name="lastName" placeholder="Shrestha" required/></div>
      </div>
      <div class="fg"><label>Email</label><input type="email" name="email" placeholder="you@example.com" required/></div>
      <div class="fg"><label>Phone</label><input type="tel" name="phone" placeholder="+1 571 000 0000"/></div>
      <div class="fg"><label>Message</label><textarea name="message" rows="3" placeholder="Tell us about your family's needs…" required></textarea></div>
      <button class="form-submit" id="form-submit" type="submit">${escapeHtml(home.contactSection.submitLabel)}</button>
    </form>
  </div>
</section>

<!-- ============ CLOSING ============ -->
<section class="closing" id="closing">
  <div class="wrap">
    <div class="eyebrow" style="justify-content:center;">${escapeHtml(home.closing.eyebrow)}</div>
    <h2>${escapeHtml(home.closing.headingStart)} <em>${escapeHtml(home.closing.headingHighlight)}</em></h2>
    <div class="closing-ctas">
      <a href="${escapeHtml(home.closing.websiteBtnUrl)}" class="btn btn-ghost" style="border-color:var(--marigold); color:var(--marigold);"${linkAttrs(home.closing.websiteBtnUrl)}>${escapeHtml(home.closing.websiteBtnLabel)}</a>
      <a href="${escapeHtml(home.closing.primaryBtnUrl)}" class="btn btn-primary" style="background:var(--marigold); color:var(--forest);"${linkAttrs(home.closing.primaryBtnUrl)}>${escapeHtml(home.closing.primaryBtnLabel)}</a>
    </div>
    <div class="contact-strip">
${closingStrip}
    </div>
  </div>
</section>

<!-- ============ FOOTER ============ -->
${renderFooter(site, { isHome: true })}

<script src="script.js"></script>
</body>
</html>
`;
}

function renderPrivacyPage(site, privacy, { prefix = '' } = {}) {
  const logoSrc = normalizeAssetPath(site.logo, prefix);
  const blocksHtml = renderPrivacyBlocks(privacy.body);
  const title = privacy.data.title || 'Privacy Policy';
  const seoTitle = privacy.data.seoTitle || `${title} | ${site.siteName}`;
  const seoDesc =
    privacy.data.seoDescription ||
    `Privacy Policy and legal disclaimer information for ${site.siteName}.`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1.0"/>
<title>${escapeHtml(seoTitle)}</title>
<meta name="description" content="${escapeHtml(seoDesc)}"/>
<meta name="robots" content="noindex, follow"/>
<link rel="preconnect" href="https://fonts.googleapis.com"/>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin/>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,300;9..144,400;9..144,500;9..144,600;9..144,700&family=Work+Sans:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet"/>
<link rel="icon" type="image/png" href="${escapeHtml(logoSrc)}"/>
<link rel="stylesheet" href="${prefix}style.css"/>
<script defer data-domain="pipalsewa.com" src="https://plausible.io/js/script.js"></script>
</head>
<body>

${renderHeader(site, { isHome: false, prefix })}

<!-- MAIN CONTENT -->
<main class="privacy-section">
  <div class="wrap privacy-container">
    <h1 class="privacy-title">${escapeHtml(title)}</h1>
    <div class="privacy-card">
${blocksHtml}
    </div>
  </div>
</main>

<!-- FOOTER -->
${renderFooter(site, { isHome: false, prefix })}

<script src="${prefix}script.js"></script>
</body>
</html>
`;
}

// ---- Build Execution ----

function copyRecursive(src, dest) {
  if (!fs.existsSync(src)) return;
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      if (entry === '.DS_Store') continue;
      copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

function build() {
  const site = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'site.json'), 'utf8'));
  const home = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'home.json'), 'utf8'));
  const privacyRaw = fs.readFileSync(path.join(ROOT, 'content', 'privacy.md'), 'utf8');
  const privacy = parseFrontmatter(privacyRaw);

  const indexHtml = renderHomePage(site, home);
  const privacyHtml = renderPrivacyPage(site, privacy, { prefix: '' });
  const privacySubHtml = renderPrivacyPage(site, privacy, { prefix: '../' });

  // Write generated HTML in repo root (keeps local preview working directly)
  fs.writeFileSync(path.join(ROOT, 'index.html'), indexHtml, 'utf8');
  fs.writeFileSync(path.join(ROOT, 'privacy.html'), privacyHtml, 'utf8');
  fs.mkdirSync(path.join(ROOT, 'privacypolicy'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'privacypolicy', 'index.html'), privacySubHtml, 'utf8');

  // Assemble clean dist/ folder for GitHub Pages deployment
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(DIST, { recursive: true });

  for (const item of [
    'index.html',
    'privacy.html',
    'privacypolicy',
    'style.css',
    'script.js',
    'img',
    'admin',
    'CNAME',
  ]) {
    copyRecursive(path.join(ROOT, item), path.join(DIST, item));
  }

  // Prevent GitHub Pages Jekyll from ignoring files or folders
  fs.writeFileSync(path.join(DIST, '.nojekyll'), '', 'utf8');

  console.log('Built index.html, privacy.html, privacypolicy/index.html, and dist/');
}

build();
