import { site, assetUrl, telHref } from '../lib/content.js';
import SectionTitle from './SectionTitle.jsx';

function Fact({ label, children }) {
  return (
    <li>
      <i className="bi bi-chevron-right" /> <strong>{label}:</strong> <span>{children}</span>
    </li>
  );
}

export default function About() {
  const a = site.about;
  const phoneLink = site.showPhone ? telHref(site.phone) : '';
  const facts = [
    { label: 'City', value: site.location },
    { label: 'Degree', value: a.degree },
    { label: 'Company', value: a.employer },
    { label: 'Role', value: a.role },
    { label: 'Email', value: site.email ? <a href={`mailto:${site.email}`}>{site.email}</a> : '' },
    {
      label: 'Phone',
      value: site.showPhone && site.phone ? (phoneLink ? <a href={phoneLink}>{site.phone}</a> : site.phone) : '',
    },
  ].filter((f) => f.value);
  const half = Math.ceil(facts.length / 2);
  const columns = [facts.slice(0, half), facts.slice(half)].filter((c) => c.length);

  return (
    <section id="about" className="about section">
      <SectionTitle title={a.title} intro={a.intro} />

      <div className="container" data-aos="fade-up" data-aos-delay="100">
        <div className="row gy-4 justify-content-center">
          <div className="col-lg-4">
            <img src={assetUrl(site.profileImage)} className="img-fluid" alt={`Profile placeholder for ${site.name}`} />
          </div>
          <div className="col-lg-8 content">
            <h2>{a.heading}</h2>
            <p className="fst-italic py-3">{a.lead}</p>
            <div className="row">
              {columns.map((col, i) => (
                <div className="col-lg-6" key={i}>
                  <ul>
                    {col.map((f) => (
                      <Fact key={f.label} label={f.label}>
                        {f.value}
                      </Fact>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <p className="py-3">{a.body}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
