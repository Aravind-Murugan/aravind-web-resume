// Link targets for the phone number and the email address typed in /admin.
// This file imports nothing, so the resume PDF builder can use it without loading the site's content.

/**
 * A `tel:` link target for a phone number typed in /admin. Spaces, dashes and
 * brackets are dropped. A number that already starts with "+" is kept as it is;
 * a bare 10-digit number gets the Indian country code (+91). Returns '' when
 * there are no digits, so the caller can fall back to plain text.
 */
export function telHref(phone) {
  const raw = String(phone || '').trim();
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (raw.startsWith('+')) return `tel:+${digits}`;
  if (digits.length === 10) return `tel:+91${digits}`;
  return `tel:${digits}`;
}

/**
 * A `mailto:` link target for an email address typed in /admin. Only addresses made of plain characters
 * are accepted, so nothing can be smuggled into the URL. Returns '' otherwise, so the caller can fall back to plain text.
 */
export function mailHref(email) {
  const value = String(email || '').trim();
  return /^[^\s@<>"',;?&]+@[^\s@<>"',;?&]+\.[^\s@<>"',;?&]+$/.test(value) ? `mailto:${value}` : '';
}
