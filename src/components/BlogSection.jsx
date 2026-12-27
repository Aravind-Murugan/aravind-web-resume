import { Link } from 'react-router-dom';
import { posts, site } from '../lib/content.js';
import SectionTitle from './SectionTitle.jsx';
import BlogCarousel from './BlogCarousel.jsx';

export default function BlogSection() {
  // How many of the newest posts rotate in the carousel; "View all posts" lists every one of them.
  const count = Number.isInteger(site.blog.latestCount) && site.blog.latestCount > 0 ? site.blog.latestCount : 6;
  const latest = posts.slice(0, count);

  return (
    <section id="blog" className="blog section">
      <SectionTitle title={site.blog.title} intro={site.blog.intro} />

      <div className="container">
        {latest.length === 0 ? (
          <p className="text-center">No posts yet.</p>
        ) : (
          <div data-aos="fade-up" data-aos-delay="100">
            <BlogCarousel posts={latest} />
          </div>
        )}

        <div className="text-center mt-4" data-aos="fade-up">
          <Link to="/blog" className="btn-pill">
            View all posts
          </Link>
        </div>
      </div>
    </section>
  );
}
