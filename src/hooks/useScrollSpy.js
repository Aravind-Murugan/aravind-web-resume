import { useEffect, useState } from 'react';

/**
 * Scrollspy ported from the MyResume template: a section counts as "current"
 * once the point 200px below the top of the viewport has reached it. The last
 * matching section wins, and the previous one stays active while the page is
 * between two linked sections (for example over the Stats band).
 */
export default function useScrollSpy(ids, enabled) {
  const [active, setActive] = useState(ids[0]);
  const key = ids.join('|');

  useEffect(() => {
    if (!enabled) return undefined;
    const list = key.split('|');
    let frame = 0;

    const update = () => {
      frame = 0;
      const position = window.scrollY + 200;
      let current = null;
      for (const id of list) {
        const el = document.getElementById(id);
        if (el && position >= el.offsetTop && position <= el.offsetTop + el.offsetHeight) current = id;
      }
      if (current) setActive(current);
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    window.addEventListener('load', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      window.removeEventListener('load', onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [key, enabled]);

  return active;
}
