import { Link, useParams } from 'react-router-dom';
import { posts, site, formatDate, safeUrl } from '../lib/content.js';
import Markdown from '../components/Markdown.jsx';

export default function BlogPost() {
  const { slug } = useParams();
  const post = posts.find((p) => p.slug === slug);

  if (!post) {
    return (
      <section className="section">
        <title>{`Post not found | ${site.name}`}</title>
        <div className="container text-center py-5">
          <h1>Post not found</h1>
          <p className="mb-4">This post does not exist, or it has not been published yet.</p>
          <Link to="/blog" className="btn-pill">
            All posts
          </Link>
        </div>
      </section>
    );
  }

  const repo = safeUrl(post.repo);

  return (
    <>
      <title>{`${post.title} | ${site.name}`}</title>

      <div className="page-title">
        <div className="container d-lg-flex justify-content-between align-items-center">
          <h1 className="mb-2 mb-lg-0 post-heading">{post.title}</h1>
          <nav className="breadcrumbs" aria-label="Breadcrumb">
            <ol>
              <li>
                <Link to="/">Home</Link>
              </li>
              <li>
                <Link to="/blog">{site.blog.title}</Link>
              </li>
              <li className="current">Post</li>
            </ol>
          </nav>
        </div>
      </div>

      <section className="blog blog-post section">
        <div className="container">
          <article className="post-article">
            <div className="post-meta">
              <time dateTime={post.date}>{formatDate(post.date)}</time>
              {post.tags.length > 0 ? (
                <ul className="tag-list" aria-label="Tags">
                  {post.tags.map((tag) => (
                    <li key={tag}>
                      <Link to={`/blog?tag=${encodeURIComponent(tag)}`}>{tag}</Link>
                    </li>
                  ))}
                </ul>
              ) : null}
              {repo !== '#' ? (
                <a href={repo} target="_blank" rel="noopener noreferrer" className="post-repo">
                  <i className="bi bi-github" /> Source repository
                </a>
              ) : null}
            </div>

            <Markdown>{post.body}</Markdown>

            <p className="mt-5">
              <Link to="/blog">
                <i className="bi bi-arrow-left" /> Back to all posts
              </Link>
            </p>
          </article>
        </div>
      </section>
    </>
  );
}
