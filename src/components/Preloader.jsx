import { useEffect, useState } from 'react';

/** The template's spinner, shown until the page has loaded (with a time limit so a slow font never blocks it). */
export default function Preloader() {
  const [done, setDone] = useState(() => document.readyState === 'complete');

  useEffect(() => {
    if (done) return undefined;
    const finish = () => setDone(true);
    window.addEventListener('load', finish);
    const timer = window.setTimeout(finish, 2500);
    return () => {
      window.removeEventListener('load', finish);
      window.clearTimeout(timer);
    };
  }, [done]);

  return done ? null : <div id="preloader" aria-hidden="true" />;
}
