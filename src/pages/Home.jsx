import { site } from '../lib/content.js';
import Hero from '../components/Hero.jsx';
import About from '../components/About.jsx';
import Stats from '../components/Stats.jsx';
import Resume from '../components/Resume.jsx';
import Skills from '../components/Skills.jsx';
import Services from '../components/Services.jsx';
import BlogSection from '../components/BlogSection.jsx';
import Contact from '../components/Contact.jsx';

export default function Home() {
  return (
    <>
      <title>{`${site.name} | ${site.typedItems[0] || 'Resume'}`}</title>
      <Hero />
      <About />
      <Stats />
      <Resume />
      <Skills />
      <Services />
      <BlogSection />
      <Contact />
    </>
  );
}
