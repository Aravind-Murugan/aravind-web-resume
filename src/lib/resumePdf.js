/**
 * Builds the "Download resume (PDF)" file from the site's content, in the layout of a plain, ATS-friendly,
 * one-page resume: centred name, a contact line, then Education, Experience, Technical Skills and
 * Additional Links. Blog posts, services, stats and images are deliberately left out.
 *
 * This module is loaded on demand (dynamic import from the Resume section), so pdf-lib is not part of the
 * main bundle. It reads nothing but the objects it is given and makes no network requests.
 *
 * Text is set in the PDF standard fonts (Times), which every viewer has, so nothing is embedded and the
 * text stays selectable. Those fonts only cover Western European characters; anything else is turned into
 * its closest plain letter or a "?" (see `clean`), because pdf-lib refuses to draw a character it cannot encode.
 *
 * The page is meant to be one page. If the content is too long it is first shrunk a little (never below
 * MIN_SCALE, about 9.5 pt text); if it still does not fit, it runs on to a second page at normal size.
 */
import { PDFDocument, PDFString, StandardFonts, rgb } from 'pdf-lib';
import { mailHref, telHref } from './links.js';

const PAGE = { width: 612, height: 792 }; // US Letter, in points
const MIN_SCALE = 0.9;
const SCALE_STEP = 0.01;

// Sizes at scale 1. Everything (type, spacing, margins) is multiplied by the scale when the page is shrunk.
const BASE = {
  marginX: 42,
  marginTop: 38,
  marginBottom: 36,
  name: 22,
  contact: 9,
  heading: 11.5,
  body: 10.5,
  leading: 13,
  entryGap: 5,
  headingGap: 7,
  bulletIndent: 12,
  textIndent: 24,
};

const BLACK = rgb(0, 0, 0);
const GREY = rgb(0.27, 0.27, 0.27);
const BLUE = rgb(0.02, 0.39, 0.76);

/** Only web, mail and phone links go into the PDF, the same rule `safeUrl` applies on the page. */
function linkTarget(url) {
  try {
    const parsed = new URL(String(url || '').trim());
    return ['http:', 'https:', 'mailto:', 'tel:'].includes(parsed.protocol) ? parsed.href : '';
  } catch {
    return '';
  }
}

/** "https://www.linkedin.com/in/x/" becomes "linkedin.com/in/x". */
function displayUrl(url) {
  return String(url || '')
    .trim()
    .replace(/^[a-z][a-z0-9+.-]*:\/\//i, '')
    .replace(/^www\./i, '')
    .replace(/\/+$/, '');
}

function hostOf(url) {
  try {
    return new URL(String(url || '').trim()).hostname.replace(/^www\./i, '').toLowerCase();
  } catch {
    return '';
  }
}

/** File name for the download: "Aravind M" becomes "Aravind_M_Resume.pdf". */
export function resumePdfFileName(site) {
  const base = String(site?.name || '')
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return `${base || 'My'}_Resume.pdf`;
}

/** Lay out the whole resume once at the given scale. Returns the finished document. */
async function render({ site, resume, skills }, scale) {
  const s = Object.fromEntries(Object.entries(BASE).map(([key, value]) => [key, value * scale]));
  const contentWidth = PAGE.width - s.marginX * 2;

  const doc = await PDFDocument.create();
  const regular = await doc.embedFont(StandardFonts.TimesRoman);
  const bold = await doc.embedFont(StandardFonts.TimesRomanBold);
  const italic = await doc.embedFont(StandardFonts.TimesRomanItalic);

  const supported = new Set(regular.getCharacterSet());

  /** Make a string safe to draw: one line, only characters the font can encode. */
  function clean(value) {
    const out = [];
    for (const ch of String(value ?? '').normalize('NFC')) {
      const cp = ch.codePointAt(0);
      if (/\p{Cf}/u.test(ch)) {
        continue; // zero-width joiners, byte-order marks and the like: nothing to draw
      } else if (/\s/u.test(ch) || cp < 32 || cp === 0x7f) {
        out.push(' ');
      } else if (supported.has(cp)) {
        out.push(ch);
      } else {
        // Drop the accent ("ž" -> "z"); if nothing printable is left, show a "?".
        const base = ch.normalize('NFKD').replace(/\p{M}/gu, '');
        out.push(base && [...base].every((c) => supported.has(c.codePointAt(0))) ? base : '?');
      }
    }
    return out.join('').replace(/ {2,}/g, ' ').trim();
  }

  let page = null;
  let y = 0; // distance from the top edge of the page to the next line

  function newPage() {
    page = doc.addPage([PAGE.width, PAGE.height]);
    y = s.marginTop;
  }

  /** Start a new page unless `height` more points still fit on this one. */
  function ensure(height) {
    if (!page || y + height > PAGE.height - s.marginBottom) newPage();
  }

  const py = (top) => PAGE.height - top; // top-based y to PDF y

  function addLink(url, x, baselineTop, width, size) {
    const ref = doc.context.register(
      doc.context.obj({
        Type: 'Annot',
        Subtype: 'Link',
        Rect: [x, py(baselineTop) - size * 0.25, x + width, py(baselineTop) + size * 0.8],
        Border: [0, 0, 0],
        A: { Type: 'Action', S: 'URI', URI: PDFString.of(url) },
      }),
    );
    page.node.addAnnot(ref);
  }

  /** Draw one piece of text at x, with the baseline at `baselineTop`. A `link` makes it blue, underlined and clickable. */
  function drawRun(piece, x, baselineTop) {
    const width = piece.font.widthOfTextAtSize(piece.text, piece.size);
    page.drawText(piece.text, {
      x,
      y: py(baselineTop),
      size: piece.size,
      font: piece.font,
      color: piece.link ? BLUE : piece.color || BLACK,
    });
    if (piece.link) {
      page.drawLine({
        start: { x, y: py(baselineTop) - 1.4 },
        end: { x: x + width, y: py(baselineTop) - 1.4 },
        thickness: 0.5,
        color: BLUE,
      });
      addLink(piece.link, x, baselineTop, width, piece.size);
    }
    return width;
  }

  /**
   * Greedy word wrap of mixed runs. Returns lines; each line is a list of { run, text, x }.
   * A word wider than a whole line is cut by characters so it can never run off the page.
   */
  function wrap(runs, maxWidth) {
    const words = [];
    for (const piece of runs) {
      if (!piece.text) continue;
      for (const part of piece.text.match(/\s+|\S+/g) || []) {
        words.push({ run: piece, text: part, space: /^\s/.test(part) });
      }
    }
    const lines = [[]];
    let used = 0;
    const push = (piece, text, width) => {
      const line = lines[lines.length - 1];
      const last = line[line.length - 1];
      if (last && last.run === piece) last.text += text;
      else line.push({ run: piece, text, x: used });
      used += width;
    };
    for (const word of words) {
      const { font, size } = word.run;
      if (word.space) {
        if (used > 0) push(word.run, ' ', font.widthOfTextAtSize(' ', size));
        continue;
      }
      const width = font.widthOfTextAtSize(word.text, size);
      if (used + width > maxWidth && used > 0) {
        lines.push([]);
        used = 0;
      }
      if (width <= maxWidth) {
        push(word.run, word.text, width);
        continue;
      }
      let chunk = '';
      for (const ch of word.text) {
        if (chunk && font.widthOfTextAtSize(chunk + ch, size) > maxWidth) {
          push(word.run, chunk, font.widthOfTextAtSize(chunk, size));
          lines.push([]);
          used = 0;
          chunk = ch;
        } else {
          chunk += ch;
        }
      }
      if (chunk) push(word.run, chunk, font.widthOfTextAtSize(chunk, size));
    }
    // A trailing space is harmless on screen, but it would widen the underline of a link.
    for (const line of lines) {
      const last = line[line.length - 1];
      if (last) last.text = last.text.replace(/ +$/, '');
    }
    return lines.filter((line) => line.length > 0);
  }

  /** Draw wrapped lines starting at x. Each line takes one `leading`. */
  function drawLines(lines, x) {
    for (const line of lines) {
      ensure(s.leading);
      const baseline = y + s.leading * 0.8;
      for (const part of line) drawRun({ ...part.run, text: part.text }, x + part.x, baseline);
      y += s.leading;
    }
  }

  const run = (text, font = regular, extra = {}) => ({ text: clean(text), font, size: s.body, ...extra });
  const space = () => ({ text: ' ', font: regular, size: s.body });

  // ---- Header -----------------------------------------------------------------------------------------
  newPage();

  const name = clean(site.name);
  if (name) {
    const width = bold.widthOfTextAtSize(name, s.name);
    page.drawText(name, {
      x: Math.max(s.marginX, (PAGE.width - width) / 2),
      y: py(y + s.name * 0.8),
      size: s.name,
      font: bold,
      color: BLACK,
    });
    y += s.name * 1.25;
  }

  // Contact line: location | phone (only when "show phone" is on) | email | LinkedIn | GitHub
  const social = Array.isArray(site.social) ? site.social : [];
  const findSocial = (host) => social.find((item) => hostOf(item.url) === host);
  const contact = [];
  if (site.location) contact.push({ text: clean(site.location) });
  // The phone number is a tel: link and the email a mailto: link, so both can be tapped in a PDF viewer.
  if (site.showPhone && site.phone) contact.push({ text: clean(site.phone), link: linkTarget(telHref(site.phone)) });
  if (site.email) contact.push({ text: clean(site.email), link: linkTarget(mailHref(site.email)) });
  for (const host of ['linkedin.com', 'github.com']) {
    const item = findSocial(host);
    if (item) contact.push({ text: clean(displayUrl(item.url)), link: linkTarget(item.url) });
  }

  const separator = ' | ';
  const sepWidth = regular.widthOfTextAtSize(separator, s.contact);
  const contactLines = [[]];
  let contactUsed = 0;
  for (const item of contact.filter((c) => c.text)) {
    const w = regular.widthOfTextAtSize(item.text, s.contact);
    let line = contactLines[contactLines.length - 1];
    if (line.length && contactUsed + sepWidth + w > contentWidth) {
      line = [];
      contactLines.push(line);
      contactUsed = 0;
    }
    contactUsed += (line.length ? sepWidth : 0) + w;
    line.push({ ...item, w });
  }
  for (const line of contactLines.filter((l) => l.length)) {
    const total = line.reduce((sum, item, i) => sum + item.w + (i ? sepWidth : 0), 0);
    let x = Math.max(s.marginX, (PAGE.width - total) / 2);
    const baseline = y + s.contact * 0.9;
    line.forEach((item, i) => {
      if (i) x += drawRun({ text: separator, font: regular, size: s.contact, color: GREY }, x, baseline);
      x += drawRun(
        { text: item.text, font: regular, size: s.contact, color: GREY, link: item.link || undefined },
        x,
        baseline,
      );
    });
    y += s.contact * 1.35;
  }
  y += 3 * scale;

  // ---- Building blocks -----------------------------------------------------------------------------------
  function heading(title, keepWith = 46 * scale) {
    const text = clean(title).toUpperCase();
    if (!text) return;
    ensure(s.headingGap + s.heading * 1.6 + keepWith);
    y += s.headingGap;
    drawRun({ text, font: bold, size: s.heading }, s.marginX, y + s.heading * 0.8);
    y += s.heading * 1.25;
    page.drawLine({
      start: { x: s.marginX, y: py(y) },
      end: { x: PAGE.width - s.marginX, y: py(y) },
      thickness: 0.7,
      color: BLACK,
    });
    y += 4 * scale;
  }

  /** The wrapped left-hand text of a "left ........ right" line, leaving room for the right-hand text. */
  function splitLayout(leftRuns, rightText) {
    const right = clean(rightText);
    const rightWidth = right ? regular.widthOfTextAtSize(right, s.body) : 0;
    const lines = wrap(leftRuns, contentWidth - (rightWidth ? rightWidth + 14 * scale : 0));
    // A line with nothing on either side (an entry whose company or role was left empty) takes no room.
    const rows = lines.length || (right ? 1 : 0);
    return { lines, right, rightWidth, height: rows * s.leading, rows };
  }

  /** "Left text ........ right text" on one line; the left text wraps if it would touch the right text. */
  function drawSplit(layout) {
    if (!layout.rows) return;
    ensure(layout.height);
    const top = y;
    drawLines(layout.lines, s.marginX); // left text first, so text extraction reads "Company, Location"
    if (!layout.lines.length) y += s.leading;
    if (layout.right) {
      drawRun(
        { text: layout.right, font: regular, size: s.body },
        PAGE.width - s.marginX - layout.rightWidth,
        top + s.leading * 0.8,
      );
    }
  }

  /** One education / experience entry: two header lines and, optionally, bullets with a hanging indent. */
  function entry({ title, place, role, period, bullets = [] }) {
    const cleanBullets = bullets.map((b) => clean(b)).filter(Boolean);
    const bulletWidth = contentWidth - s.textIndent;
    const first = splitLayout([run(title, bold)], place);
    const second = splitLayout([run(role, italic)], period);
    const firstBullet = cleanBullets.length ? wrap([run(cleanBullets[0])], bulletWidth).length : 0;
    // Keep the two header lines and the first bullet together on one page.
    ensure(first.height + second.height + firstBullet * s.leading);

    drawSplit(first);
    drawSplit(second);
    for (const bullet of cleanBullets) {
      const lines = wrap([run(bullet)], bulletWidth);
      ensure(s.leading);
      drawRun({ text: '\u2022', font: regular, size: s.body }, s.marginX + s.bulletIndent, y + s.leading * 0.8);
      drawLines(lines, s.marginX + s.textIndent);
    }
    y += s.entryGap;
  }

  // ---- Education ----------------------------------------------------------------------------------------
  const education = Array.isArray(resume.education) ? resume.education : [];
  if (education.length) {
    heading(resume.educationTitle || 'Education');
    for (const item of education) {
      entry({ title: item.institution, place: item.location, role: item.degree, period: item.period });
    }
  }

  // ---- Experience ----------------------------------------------------------------------------------------
  const experience = Array.isArray(resume.experience) ? resume.experience : [];
  if (experience.length) {
    heading(resume.experienceTitle || 'Experience');
    for (const item of experience) {
      entry({
        title: item.company,
        place: item.location,
        role: item.role,
        period: item.period,
        bullets: Array.isArray(item.bullets) ? item.bullets : [],
      });
    }
  }

  // ---- Technical skills ----------------------------------------------------------------------------------
  const groups = (Array.isArray(skills.groups) ? skills.groups : []).filter(
    (group) => clean(group.name) && Array.isArray(group.items) && group.items.length,
  );
  if (groups.length) {
    heading('Technical Skills', 30 * scale);
    for (const group of groups) {
      const items = group.items.map((item) => clean(item)).filter(Boolean).join(', ');
      drawLines(wrap([run(`${clean(group.name)}:`, bold), space(), run(items)], contentWidth), s.marginX);
      y += 2 * scale;
    }
  }

  // ---- Additional links: this website first, then the social list except email, LinkedIn and GitHub --------
  const shownInHeader = new Set(['linkedin.com', 'github.com']);
  const websiteTarget = linkTarget(site.website);
  const websiteLink = websiteTarget.startsWith('http') ? [{ label: 'Website', url: websiteTarget }] : [];
  const extras = [
    ...websiteLink,
    ...social.filter((item) => {
      const target = linkTarget(item.url);
      return (
        target.startsWith('http') &&
        !shownInHeader.has(hostOf(item.url)) &&
        !(websiteLink.length && displayUrl(target) === displayUrl(websiteTarget)) // already listed above
      );
    }),
  ];
  if (extras.length) {
    heading('Additional Links', 30 * scale);
    for (const item of extras) {
      const label = clean(item.label);
      const runs = [];
      if (label) runs.push(run(`${label}:`, bold), space());
      runs.push(run(displayUrl(item.url), regular, { link: linkTarget(item.url) }));
      drawLines(wrap(runs, contentWidth), s.marginX);
    }
  }

  doc.setTitle(`${name || 'Resume'} - Resume`, { showInWindowTitleBar: true });
  if (name) doc.setAuthor(name);
  doc.setCreator('Personal web resume');
  doc.setProducer('pdf-lib');
  const now = new Date();
  doc.setCreationDate(now);
  doc.setModificationDate(now);
  return doc;
}

/**
 * Builds the PDF and returns its bytes. The content is laid out at full size first and shrunk step by step
 * (down to MIN_SCALE) until it fits on one page; if it never does, the full-size two-page version is returned.
 * @param {{ site: object, resume: object, skills: object }} content the objects from src/content/*.json
 * @returns {Promise<Uint8Array>}
 */
export async function buildResumePdf(content) {
  const data = { site: content.site || {}, resume: content.resume || {}, skills: content.skills || {} };
  const full = await render(data, 1);
  if (full.getPageCount() <= 1) return full.save();
  for (let scale = 1 - SCALE_STEP; scale >= MIN_SCALE - 1e-9; scale -= SCALE_STEP) {
    const smaller = await render(data, scale);
    if (smaller.getPageCount() <= 1) return smaller.save();
  }
  return full.save();
}
