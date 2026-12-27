import { resume, site } from '../lib/content.js';
import SectionTitle from './SectionTitle.jsx';

const joinParts = (...parts) => parts.filter(Boolean).join(', ');

export default function Resume() {
  const contactLines = [site.location, site.showPhone ? site.phone : '', site.email].filter(Boolean);

  return (
    <section id="resume" className="resume section">
      <SectionTitle title={resume.title} intro={resume.intro} />

      <div className="container">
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
                  <li key={line}>{line}</li>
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
