import { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import AOS from 'aos';
import Header from './Header.jsx';
import Footer from './Footer.jsx';
import ScrollTop from './ScrollTop.jsx';
import Preloader from './Preloader.jsx';
import ScrollToHash from './ScrollToHash.jsx';

export default function Layout() {
  // Same settings as the template's main.js.
  useEffect(() => {
    AOS.init({
      duration: 600,
      easing: 'ease-in-out',
      once: true,
      mirror: false,
      disable: () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    });
  }, []);

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Header />
      <main id="main" className="main">
        <Outlet />
      </main>
      <Footer />
      <ScrollTop />
      <Preloader />
      <ScrollToHash />
    </>
  );
}
