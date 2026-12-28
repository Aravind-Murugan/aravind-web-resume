// Describes the shape of each content file so the admin page can build a form for it.
//
// Node types: string | text | image | number | boolean | select | object | list
// Fields that are not described here are left untouched when a file is saved.
//
// An `image` field is an upload (PNG, JPG, WebP, GIF, AVIF or SVG). The picked file is committed to
// public/img/<name>-<hash>.<ext> when the form is saved, and the field holds that path (img/…).
// `required: true` hides the "Remove image" button.

const str = (label, extra = {}) => ({ type: 'string', label, ...extra });
const text = (label, extra = {}) => ({ type: 'text', label, ...extra });
const img = (label, extra = {}) => ({ type: 'image', label, ...extra });

const ICON_HELP = 'A Bootstrap Icons class such as bi-github (see icons.getbootstrap.com).';

const siteSchema = {
  type: 'object',
  fields: {
    name: str('Name', { help: 'Shown in the hero, the footer and the browser tab.' }),
    typedItems: {
      type: 'list',
      label: 'Typed headline items',
      help: 'The hero cycles through these after "I\'m".',
      item: str('Item'),
      addLabel: 'Add item',
    },
    heroImage: img('Hero background image', {
      name: 'hero-background',
      required: true,
      help: 'The wide picture behind the headline at the top of the page.',
    }),
    heroPortrait: img('Hero portrait', {
      name: 'hero-portrait',
      help: 'A cut-out photo with a transparent background (PNG, WebP or AVIF work best), shown at the right of the hero. Remove it to hide the portrait.',
    }),
    profileImage: img('Profile image', {
      name: 'profile',
      required: true,
      help: 'The photo in the About section. The default is a placeholder: replace it with your own photo.',
    }),
    location: str('Location'),
    email: str('Email', { help: 'The contact form sends to this address.' }),
    phone: str('Phone'),
    showPhone: { type: 'boolean', label: 'Show my phone number on the public site' },
    website: str('Website address', {
      help: 'The address of this site (https://…). It is printed under "Additional Links" in the downloadable resume PDF. Leave it empty to leave it out.',
    }),
    social: {
      type: 'list',
      label: 'Social links',
      item: {
        type: 'object',
        fields: { label: str('Label'), icon: str('Icon', { help: ICON_HELP }), url: str('URL', { help: 'https://… or mailto:…' }) },
      },
      itemLabel: (v) => v?.label,
      addLabel: 'Add link',
    },
    about: {
      type: 'object',
      label: 'About section',
      fields: {
        title: str('Section title'),
        intro: text('Intro text'),
        heading: str('Heading'),
        lead: text('Lead sentence'),
        degree: str('Degree'),
        employer: str('Employer'),
        role: str('Role'),
        body: text('Body text', { rows: 6 }),
      },
    },
    stats: {
      type: 'list',
      label: 'Stats band',
      help: 'Only use numbers that are true and that you can back up.',
      item: {
        type: 'object',
        fields: {
          icon: str('Icon', { help: ICON_HELP }),
          value: { type: 'number', label: 'Number' },
          suffix: str('Suffix', { help: 'For example +' }),
          label: str('Label'),
        },
      },
      itemLabel: (v) => v?.label,
      addLabel: 'Add stat',
    },
    blog: {
      type: 'object',
      label: 'Blog section',
      fields: {
        title: str('Title'),
        intro: text('Intro'),
        latestCount: { type: 'number', label: 'Posts in the home page carousel' },
      },
    },
    contact: {
      type: 'object',
      label: 'Contact section',
      fields: { title: str('Title'), intro: text('Intro') },
    },
    footer: { type: 'object', label: 'Footer', fields: { tagline: text('Tagline', { rows: 2 }) } },
  },
};

const resumeSchema = {
  type: 'object',
  fields: {
    title: str('Section title'),
    intro: text('Intro'),
    summary: {
      type: 'object',
      label: 'Summary',
      fields: { title: str('Heading'), name: str('Name'), text: text('Summary text', { rows: 5 }) },
    },
    educationTitle: str('Education heading'),
    education: {
      type: 'list',
      label: 'Education',
      item: {
        type: 'object',
        fields: {
          degree: str('Degree'),
          period: str('Period'),
          institution: str('Institution'),
          location: str('Location'),
          description: text('Description (optional)'),
        },
      },
      itemLabel: (v) => v?.degree,
      addLabel: 'Add education',
    },
    experienceTitle: str('Experience heading'),
    experience: {
      type: 'list',
      label: 'Professional experience',
      item: {
        type: 'object',
        fields: {
          role: str('Role'),
          period: str('Period'),
          company: str('Company'),
          location: str('Location'),
          bullets: { type: 'list', label: 'Bullet points', item: text('Bullet', { rows: 2 }), addLabel: 'Add bullet' },
        },
      },
      itemLabel: (v) => [v?.role, v?.company].filter(Boolean).join(' · '),
      addLabel: 'Add role',
    },
  },
};

const skillsSchema = {
  type: 'object',
  fields: {
    title: str('Section title'),
    intro: text('Intro'),
    groups: {
      type: 'list',
      label: 'Skill groups',
      item: {
        type: 'object',
        fields: {
          name: str('Group name'),
          items: { type: 'list', label: 'Skills', item: str('Skill'), addLabel: 'Add skill' },
        },
      },
      itemLabel: (v) => v?.name,
      addLabel: 'Add group',
    },
  },
};

const servicesSchema = {
  type: 'object',
  fields: {
    title: str('Section title'),
    intro: text('Intro'),
    items: {
      type: 'list',
      label: 'Services',
      item: {
        type: 'object',
        fields: {
          title: str('Title'),
          description: text('Description'),
          icon: str('Icon', { help: ICON_HELP }),
          color: { type: 'select', label: 'Colour', options: ['cyan', 'orange', 'teal', 'red', 'indigo', 'pink'] },
        },
      },
      itemLabel: (v) => v?.title,
      addLabel: 'Add service',
    },
  },
};

/** The JSON files the admin page can edit, one tab each. */
export const FILES = [
  { key: 'site', tab: 'Profile & Site', path: 'src/content/site.json', schema: siteSchema },
  { key: 'resume', tab: 'Resume', path: 'src/content/resume.json', schema: resumeSchema },
  { key: 'skills', tab: 'Skills', path: 'src/content/skills.json', schema: skillsSchema },
  { key: 'services', tab: 'Services', path: 'src/content/services.json', schema: servicesSchema },
];

export const BLOG_DIR = 'src/content/blog';

/** A new, empty value for a schema node (used by the "Add" buttons). */
export function blank(node) {
  switch (node.type) {
    case 'string':
    case 'text':
    case 'image':
      return '';
    case 'number':
      return 0;
    case 'boolean':
      return false;
    case 'select':
      return node.options[0];
    case 'list':
      return [];
    case 'object':
      return Object.fromEntries(Object.entries(node.fields).map(([key, child]) => [key, blank(child)]));
    default:
      return null;
  }
}
