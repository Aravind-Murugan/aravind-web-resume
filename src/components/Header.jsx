import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import useScrollSpy from '../hooks/useScrollSpy.js';
import ThemeToggle from './ThemeToggle.jsx';

// Order matches the order of the sections on the home page.
const LINKS = [
  { id: 'hero', label: 'Home', icon: 'bi-house' },
  { id: 'about', label: 'About', icon: 'bi-person' },
  { id: 'resume', label: 'Resume', icon: 'bi-file-earmark-text' },
  { id: 'skills', label: 'Skills', icon: 'bi-lightning-charge' },
  { id: 'services', label: 'Services', icon: 'bi-hdd-stack' },
  { id: 'blog', label: 'Blog', icon: 'bi-journal-text' },
  { id: 'contact', label: 'Contact', icon: 'bi-envelope' },
];
const IDS = LINKS.map((l) => l.id);

export default function Header() {
  const { pathname } = useLocation();
  // The menu is "open" only for the page it was opened on, so any navigation closes it.
  const [openOn, setOpenOn] = useState(null);
  const open = openOn === pathname;
  const onHome = pathname === '/';
  const onBlog = pathname === '/blog' || pathname.startsWith('/blog/');
  const spy = useScrollSpy(IDS, onHome);
  const active = onHome ? spy : onBlog ? 'blog' : null;

  const toggle = () => setOpenOn(open ? null : pathname);
  const close = () => setOpenOn(null);

  return (
    <>
      <header id="header" className={`header d-flex flex-column justify-content-center${open ? ' header-show' : ''}`}>
        <i
          className={`header-toggle d-xl-none bi ${open ? 'bi-x' : 'bi-list'}`}
          role="button"
          tabIndex={0}
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          aria-controls="navmenu"
          onClick={toggle}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              toggle();
            }
          }}
        />

        <nav id="navmenu" className="navmenu" aria-label="Main">
          <ul>
            {LINKS.map((link) => (
              <li key={link.id}>
                <Link
                  to={link.id === 'hero' ? '/' : `/#${link.id}`}
                  className={active === link.id ? 'active' : undefined}
                  aria-current={active === link.id ? 'true' : undefined}
                  onClick={close}
                >
                  <i className={`bi ${link.icon} navicon`} />
                  <span>{link.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      {/* Pinned to the top-right corner of the screen. It is a sibling of the header (not inside it) so
          nothing on the header, such as the glass panel on small screens, can move it. It is rendered
          by the shared layout, so it appears on every page, /admin included. */}
      <ThemeToggle />
    </>
  );
}
