import { Link } from 'react-router-dom';
import { formatDate } from '../lib/content.js';

// `animated` adds the scroll-in animation. The home page carousel turns it off because it
// animates the whole carousel instead, and a card inside a moving track should not fade on its own.
export default function BlogCard({ post, delay = 100, animated = true }) {
  const aos = animated ? { 'data-aos': 'fade-up', 'data-aos-delay': delay } : {};

  return (
    <article className="blog-card h-100" {...aos}>
      <div className="blog-meta">
        <time dateTime={post.date}>{formatDate(post.date)}</time>
      </div>
      <h3>
        <Link to={`/blog/${post.slug}`}>{post.title}</Link>
      </h3>
      {post.summary ? <p>{post.summary}</p> : null}
      <div className="blog-card-footer">
        <ul className="tag-list" aria-label="Tags">
          {post.tags.map((tag) => (
            <li key={tag}>
              <Link to={`/blog?tag=${encodeURIComponent(tag)}`}>{tag}</Link>
            </li>
          ))}
        </ul>
        <Link to={`/blog/${post.slug}`} className="read-more">
          Read more <i className="bi bi-arrow-right" />
        </Link>
      </div>
    </article>
  );
}
