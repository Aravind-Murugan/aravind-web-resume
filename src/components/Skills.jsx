import { skills } from '../lib/content.js';
import SectionTitle from './SectionTitle.jsx';

/**
 * Grouped chips instead of the template's percentage bars: the resume does not rate
 * any skill, so no numbers are shown.
 */
export default function Skills() {
  return (
    <section id="skills" className="skills section">
      <SectionTitle title={skills.title} intro={skills.intro} />

      <div className="container" data-aos="fade-up" data-aos-delay="100">
        <div className="row gy-4">
          {skills.groups.map((group) => (
            <div className="col-lg-4 col-md-6" key={group.name}>
              <div className="skill-group h-100">
                <h3>{group.name}</h3>
                <ul className="skill-chips">
                  {group.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
