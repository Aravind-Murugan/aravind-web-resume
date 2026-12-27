import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { blogPlugin, cspPlugin } from './vite.plugins.js';

// VITE_BASE is computed by the deploy workflow:
//   "/"          when the repo is named <owner>.github.io
//   "/<repo>/"   for any other repo name
// Locally it is unset, so the site is served from "/".
const base = process.env.VITE_BASE || '/';

export default defineConfig({
  base,
  plugins: [react(), blogPlugin(), cspPlugin()],
});
