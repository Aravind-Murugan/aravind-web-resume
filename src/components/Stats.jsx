import { useEffect, useRef, useState } from 'react';
import { site, safeIcon } from '../lib/content.js';

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Counts up from 0 to `end` once the number scrolls into view (about 1 second, like the template). */
function CountUp({ end, suffix = '' }) {
  const target = Number.isFinite(Number(end)) ? Number(end) : 0;
  const ref = useRef(null);
  const [value, setValue] = useState(() => (prefersReducedMotion() ? target : 0));

  useEffect(() => {
    if (prefersReducedMotion() || !ref.current) return undefined;
    let frame = 0;
    const duration = 1000;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        const startedAt = performance.now();
        const tick = (now) => {
          const progress = Math.min((now - startedAt) / duration, 1);
          setValue(Math.round(target * progress));
          if (progress < 1) frame = window.requestAnimationFrame(tick);
        };
        frame = window.requestAnimationFrame(tick);
      },
      { threshold: 0.3 },
    );
    observer.observe(ref.current);
    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(frame);
    };
  }, [target]);

  return (
    <span ref={ref} className="purecounter" aria-label={`${target}${suffix}`}>
      {value}
      {suffix}
    </span>
  );
}

export default function Stats() {
  return (
    <section id="stats" className="stats section">
      <div className="container" data-aos="fade-up" data-aos-delay="100">
        <div className="row gy-4">
          {site.stats.map((s) => (
            <div key={s.label} className="col-lg-3 col-md-6 d-flex flex-column align-items-center">
              <i className={`bi ${safeIcon(s.icon)}`} />
              <div className="stats-item">
                <CountUp end={s.value} suffix={s.suffix} />
                <p>{s.label}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
