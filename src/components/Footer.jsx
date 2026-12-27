import { site, safeIcon, safeUrl } from '../lib/content.js';

export default function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer id="footer" className="footer position-relative light-background">
      <div className="container">
        <h3 className="sitename">{site.name}</h3>
        <p>{site.footer.tagline}</p>
        <div className="social-links d-flex justify-content-center">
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
        <div className="container">
          <div className="copyright">
            <span>Copyright</span> <strong className="px-1 sitename">{site.name}</strong>{' '}
            <span>All Rights Reserved</span> <span>&middot; {year}</span>
          </div>
          <div className="credits">
            {/* All the links in the footer should remain intact. */}
            {/* You can delete the links only if you've purchased the pro version. */}
            {/* Licensing information: https://bootstrapmade.com/license/ */}
            Designed by <a href="https://bootstrapmade.com/">BootstrapMade</a> &amp;{' '}
            <a href="https://inboxforms.com">Inbox Forms</a>
          </div>
        </div>
      </div>
    </footer>
  );
}
