import { useState } from 'react';
import { site, telHref } from '../lib/content.js';
import SectionTitle from './SectionTitle.jsx';

// Only addresses made of plain characters are accepted, so nothing can be smuggled into the mailto: URL.
const EMAIL_PATTERN = /^[^\s@<>"',;?&]+@[^\s@<>"',;?&]+\.[^\s@<>"',;?&]+$/;

export default function Contact() {
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [opened, setOpened] = useState(false);
  const canSend = EMAIL_PATTERN.test(site.email || '');

  const update = (field) => (e) => {
    setOpened(false);
    setForm((f) => ({ ...f, [field]: e.target.value }));
  };

  // GitHub Pages is static, so there is no server to post to. The form opens the visitor's
  // email app with the message filled in instead.
  const onSubmit = (e) => {
    e.preventDefault();
    if (!canSend) return;
    const body = `${form.message}\n\n— ${form.name} (${form.email})`;
    const href = `mailto:${site.email}?subject=${encodeURIComponent(form.subject)}&body=${encodeURIComponent(body)}`;
    setOpened(true);
    window.location.href = href;
  };

  return (
    <section id="contact" className="contact section">
      <SectionTitle title={site.contact.title} intro={site.contact.intro} />

      <div className="container" data-aos="fade" data-aos-delay="100">
        <div className="row gy-4">
          <div className="col-lg-4">
            {site.location ? (
              <div className="info-item d-flex" data-aos="fade-up" data-aos-delay="200">
                <i className="bi bi-geo-alt flex-shrink-0" />
                <div>
                  <h3>Location</h3>
                  <p>{site.location}</p>
                </div>
              </div>
            ) : null}

            {site.showPhone && site.phone ? (
              <div className="info-item d-flex" data-aos="fade-up" data-aos-delay="300">
                <i className="bi bi-telephone flex-shrink-0" />
                <div>
                  <h3>Call</h3>
                  <p>{telHref(site.phone) ? <a href={telHref(site.phone)}>{site.phone}</a> : site.phone}</p>
                </div>
              </div>
            ) : null}

            {site.email ? (
              <div className="info-item d-flex" data-aos="fade-up" data-aos-delay="400">
                <i className="bi bi-envelope flex-shrink-0" />
                <div>
                  <h3>Email</h3>
                  <p><a href={`mailto:${site.email}`}>{site.email}</a></p>
                </div>
              </div>
            ) : null}
          </div>

          <div className="col-lg-8">
            <form onSubmit={onSubmit} className="php-email-form" data-aos="fade-up" data-aos-delay="200">
              <div className="row gy-4">
                <div className="col-md-6">
                  <input
                    type="text"
                    name="name"
                    className="form-control"
                    placeholder="Your Name"
                    aria-label="Your name"
                    autoComplete="name"
                    required
                    value={form.name}
                    onChange={update('name')}
                  />
                </div>

                <div className="col-md-6">
                  <input
                    type="email"
                    name="email"
                    className="form-control"
                    placeholder="Your Email"
                    aria-label="Your email"
                    autoComplete="email"
                    required
                    value={form.email}
                    onChange={update('email')}
                  />
                </div>

                <div className="col-md-12">
                  <input
                    type="text"
                    name="subject"
                    className="form-control"
                    placeholder="Subject"
                    aria-label="Subject"
                    required
                    value={form.subject}
                    onChange={update('subject')}
                  />
                </div>

                <div className="col-md-12">
                  <textarea
                    name="message"
                    className="form-control"
                    rows="6"
                    placeholder="Message"
                    aria-label="Message"
                    required
                    value={form.message}
                    onChange={update('message')}
                  />
                </div>

                <div className="col-md-12 text-center">
                  {!canSend ? (
                    <div className="error-message d-block" role="alert">
                      No valid email address is set in the site settings, so the form is disabled.
                    </div>
                  ) : null}
                  {opened ? (
                    <div className="sent-message d-block" role="status">
                      Your email app should now open with the message ready to send. If nothing opened, write to{' '}
                      <a href={`mailto:${site.email}`}>{site.email}</a> directly.
                    </div>
                  ) : null}
                  <button type="submit" disabled={!canSend}>
                    Send Message
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
