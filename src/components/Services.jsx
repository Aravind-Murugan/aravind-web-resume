import { services, safeColor, safeIcon } from '../lib/content.js';
import { BLOBS } from './blobs.js';
import SectionTitle from './SectionTitle.jsx';

export default function Services() {
  return (
    <section id="services" className="services section">
      <SectionTitle title={services.title} intro={services.intro} />

      <div className="container">
        <div className="row gy-4">
          {services.items.map((item, i) => (
            <div className="col-lg-4 col-md-6" key={item.title} data-aos="fade-up" data-aos-delay={((i % 3) + 1) * 100}>
              <div className={`service-item item-${safeColor(item.color, i)} position-relative`}>
                <div className="icon">
                  <svg width="100" height="100" viewBox="0 0 600 600" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                    <path stroke="none" strokeWidth="0" fill="#f5f5f5" d={BLOBS[i % BLOBS.length]} />
                  </svg>
                  <i className={`bi ${safeIcon(item.icon, 'bi-gear')}`} />
                </div>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
