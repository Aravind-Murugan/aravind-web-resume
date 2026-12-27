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

import App from './App.jsx';

// Vite's BASE_URL ends with "/" ("/" or "/repo-name/"); the router wants no trailing slash.
const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || '/';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter basename={basename}>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
