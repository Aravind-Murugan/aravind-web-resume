import { useEffect, useRef, useState } from 'react';
import Typed from 'typed.js';
import { site, assetUrl, safeIcon, safeUrl } from '../lib/content.js';

export default function Hero() {
  const typedRef = useRef(null);
  const items = site.typedItems.filter(Boolean);
  const [reduceMotion] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  useEffect(() => {
    if (reduceMotion || !typedRef.current || items.length === 0) return undefined;
    // Same options as the template's main.js.
    const typed = new Typed(typedRef.current, {
      strings: items,
      loop: true,
      typeSpeed: 100,
      backSpeed: 50,
      backDelay: 2000,
    });
    return () => typed.destroy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduceMotion, items.join('|')]);

  return (
    <section id="hero" className="hero section light-background">
      <img src={assetUrl(site.heroImage)} alt="" />

      <div className="container" data-aos="zoom-out">
        <div className="row justify-content-center">
          <div className="col-lg-9">
            <h2>{site.name}</h2>
            <p>
              I&apos;m{' '}
              <span className="visually-hidden">{items.join(', ')}</span>
              <span className="typed" ref={typedRef} aria-hidden="true">
                {reduceMotion ? items[0] : null}
              </span>
            </p>
            <div className="social-links">
              {site.social.map((s) => {
                const url = safeUrl(s.url);
                const external = /^https?:/i.test(url);
                return (
                  <a
                    key={s.label}
                    href={url}
                    aria-label={s.label}
                    {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                  >
                    <i className={`bi ${safeIcon(s.icon)}`} />
                  </a>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {site.heroPortrait ? (
        <div className="hero-portrait" data-aos="fade-left" data-aos-delay="200">
          <img
            src={assetUrl(site.heroPortrait)}
            alt={`Portrait of ${site.name}`}
            width="747"
            height="1273"
            decoding="async"
          />
        </div>
      ) : null}
    </section>
  );
}
