import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';

import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap-icons/font/bootstrap-icons.css';
import 'aos/dist/aos.css';
// Template stylesheet, copied unmodified from the MyResume template.
import './assets/css/main.css';
// All additions and overrides live here.
import './assets/css/custom.css';
// Dark theme and the light / dark switch. Imported last so its dark palette overrides the above.
import './assets/css/theme.css';
import './assets/css/theme-toggle.css';
// Frosted-glass content boxes over a soft coloured backdrop (both themes).
import './assets/css/glass.css';

import App from './App.jsx';
import { initTheme } from './lib/theme.js';

// public/theme-init.js has already set the theme before first paint; this keeps it in sync
// (follows the operating system until the visitor picks a theme, and across tabs).
initTheme();

// Vite's BASE_URL ends with "/" ("/" or "/repo-name/"); the router wants no trailing slash.
const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || '/';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter basename={basename}>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
