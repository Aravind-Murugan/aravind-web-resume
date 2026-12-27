import { useEffect } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

/**
 * A single-page app does not scroll to "#section" or reset the scroll position by
 * itself. This does both: to the section named in the hash, or to the top of a new page.
 */
export default function ScrollToHash() {
  const { hash, key } = useLocation();
  const type = useNavigationType();

  useEffect(() => {
    if (hash) {
      const id = decodeURIComponent(hash.slice(1));
      const timer = window.setTimeout(() => {
        document.getElementById(id)?.scrollIntoView();
      }, 100);
      return () => window.clearTimeout(timer);
    }
    // Back/forward restore the browser's own position.
    if (type !== 'POP') window.scrollTo({ top: 0, behavior: 'instant' });
    return undefined;
  }, [hash, key, type]);

  return null;
}
