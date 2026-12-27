import fs from 'node:fs';
import path from 'node:path';
import { parsePost } from './src/lib/frontmatter.js';

const VIRTUAL_ID = 'virtual:blog-posts';
const RESOLVED_ID = '\0' + VIRTUAL_ID;

/**
 * Reads src/content/blog/*.md at build time, parses the front matter and exposes
 * the published posts as `virtual:blog-posts`.
 *
 * Posts with `draft: true` are dropped here, so a draft never ends up in the
 * public JavaScript bundle. (Remember that the Markdown file itself is still in
 * the git repository, which may be public.)
 */
export function blogPlugin() {
  let dir = path.resolve('src/content/blog');

  function readPosts() {
    if (!fs.existsSync(dir)) return [];
    return fs
      .readdirSync(dir)
      .filter((f) => f.toLowerCase().endsWith('.md'))
      .map((f) => {
        const file = path.join(dir, f);
        try {
          return parsePost(fs.readFileSync(file, 'utf8'), f.replace(/\.md$/i, ''));
        } catch (err) {
          throw new Error(`Could not parse blog post ${file}: ${err.message}`, { cause: err });
        }
      })
      .filter((p) => !p.draft)
      .sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
  }

  return {
    name: 'blog-posts',
    configResolved(config) {
      dir = path.resolve(config.root, 'src/content/blog');
    },
    resolveId(id) {
      return id === VIRTUAL_ID ? RESOLVED_ID : null;
    },
    load(id) {
      if (id !== RESOLVED_ID) return null;
      // Note: no addWatchFile(dir) here. In dev, Vite treats watched files as imports and
      // fails to resolve a directory; configureServer() below handles reloads instead.
      return `export default ${JSON.stringify(readPosts())};`;
    },
    configureServer(server) {
      server.watcher.add(dir);
      const reload = (file) => {
        const resolved = path.resolve(file).toLowerCase();
        if (!resolved.startsWith(dir.toLowerCase() + path.sep) || !resolved.endsWith('.md')) return;
        const mod = server.moduleGraph.getModuleById(RESOLVED_ID);
        if (mod) server.moduleGraph.invalidateModule(mod);
        server.ws.send({ type: 'full-reload' });
      };
      server.watcher.on('add', reload);
      server.watcher.on('change', reload);
      server.watcher.on('unlink', reload);
    },
  };
}

/**
 * Adds a Content-Security-Policy to the production HTML only (the dev server needs
 * inline scripts for hot reload). `connect-src` limits where scripts can send data,
 * which is what keeps the admin token from being posted anywhere except api.github.com
 * even if a script were ever injected.
 */
export function cspPlugin() {
  const policy = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: https:",
    "connect-src 'self' https://api.github.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');

  return {
    name: 'production-csp',
    apply: 'build',
    transformIndexHtml() {
      return [
        {
          tag: 'meta',
          attrs: { 'http-equiv': 'Content-Security-Policy', content: policy },
          injectTo: 'head-prepend',
        },
      ];
    },
  };
}
