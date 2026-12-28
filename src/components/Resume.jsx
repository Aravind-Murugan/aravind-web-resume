import { useState } from 'react';
import { mailHref, resume, site, skills, telHref } from '../lib/content.js';
import SectionTitle from './SectionTitle.jsx';

const joinParts = (...parts) => parts.filter(Boolean).join(', ');

export default function Resume() {
  // Location, phone (only when "show phone" is on) and email. The phone is a tel: link and the email a mailto: link.
  const contactLines = [
    { key: 'location', text: site.location },
    { key: 'phone', text: site.showPhone ? site.phone : '', href: site.showPhone ? telHref(site.phone) : '' },
    { key: 'email', text: site.email, href: mailHref(site.email) },
  ].filter((line) => line.text);
  const [pdfStatus, setPdfStatus] = useState('idle'); // 'idle' | 'busy' | 'error'

  // The PDF is built here in the browser from the same content as this page. The builder (and pdf-lib) is
  // only downloaded when the button is pressed, so it adds nothing to the first page load.
  async function downloadPdf() {
    if (pdfStatus === 'busy') return;
    setPdfStatus('busy');
    try {
      const { buildResumePdf, resumePdfFileName } = await import('../lib/resumePdf.js');
      const bytes = await buildResumePdf({ site, resume, skills });
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = resumePdfFileName(site);
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      setPdfStatus('idle');
    } catch (error) {
      console.error('Could not build the resume PDF', error);
      setPdfStatus('error');
    }
  }

  return (
    <section id="resume" className="resume section">
      <SectionTitle title={resume.title} intro={resume.intro} />

      <div className="container">
        <div className="resume-download" data-aos="fade-up">
          <button type="button" className="btn-pill" onClick={downloadPdf} disabled={pdfStatus === 'busy'}>
            <i className="bi bi-download" aria-hidden="true" />{' '}
            {pdfStatus === 'busy' ? 'Preparing PDF…' : 'Download resume (PDF)'}
          </button>
          <p className="resume-download-note" role="status">
            {pdfStatus === 'error' ? 'Sorry, the PDF could not be created. Please try again.' : ''}
          </p>
        </div>

        <div className="row">
          <div className="col-lg-6" data-aos="fade-up" data-aos-delay="100">
            <h3 className="resume-title">{resume.summary.title}</h3>
            <div className="resume-item pb-0">
              <h4>{resume.summary.name}</h4>
              <p>
                <em>{resume.summary.text}</em>
              </p>
              <ul>
                {contactLines.map((line) => (
                  <li key={line.key}>{line.href ? <a href={line.href}>{line.text}</a> : line.text}</li>
                ))}
              </ul>
            </div>

            <h3 className="resume-title">{resume.educationTitle}</h3>
            {resume.education.map((item) => (
              <div className="resume-item" key={`${item.degree}-${item.period}`}>
                <h4>{item.degree}</h4>
                <h5>{item.period}</h5>
                <p>
                  <em>{joinParts(item.institution, item.location)}</em>
                </p>
                {item.description ? <p>{item.description}</p> : null}
              </div>
            ))}
          </div>

          <div className="col-lg-6" data-aos="fade-up" data-aos-delay="200">
            <h3 className="resume-title">{resume.experienceTitle}</h3>
            {resume.experience.map((item) => (
              <div className="resume-item" key={`${item.role}-${item.period}`}>
                <h4>{item.role}</h4>
                <h5>{item.period}</h5>
                <p>
                  <em>{joinParts(item.company, item.location)}</em>
                </p>
                {item.bullets?.length ? (
                  <ul>
                    {item.bullets.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
