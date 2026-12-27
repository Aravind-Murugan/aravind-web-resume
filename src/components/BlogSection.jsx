import { Link } from 'react-router-dom';
import { posts, site } from '../lib/content.js';
import SectionTitle from './SectionTitle.jsx';
import BlogCard from './BlogCard.jsx';

export default function BlogSection() {
  const count = Number.isInteger(site.blog.latestCount) && site.blog.latestCount > 0 ? site.blog.latestCount : 3;
  const latest = posts.slice(0, count);

  return (
    <section id="blog" className="blog section">
      <SectionTitle title={site.blog.title} intro={site.blog.intro} />

      <div className="container">
        {latest.length === 0 ? (
          <p className="text-center">No posts yet.</p>
        ) : (
          <div className="row gy-4">
            {latest.map((post, i) => (
              <div className="col-lg-4 col-md-6" key={post.slug}>
                <BlogCard post={post} delay={((i % 3) + 1) * 100} />
              </div>
            ))}
          </div>
        )}

        <div className="text-center mt-5" data-aos="fade-up">
          <Link to="/blog" className="btn-pill">
            View all posts
          </Link>
        </div>
      </div>
    </section>
  );
}
