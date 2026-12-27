import { Link, useSearchParams } from 'react-router-dom';
import { posts, site, allTags } from '../lib/content.js';
import BlogCard from '../components/BlogCard.jsx';

export default function BlogList() {
  const [params, setParams] = useSearchParams();
  const tags = allTags();
  const selected = params.get('tag') || '';
  const visible = selected ? posts.filter((p) => p.tags.includes(selected)) : posts;

  const choose = (tag) => setParams(tag ? { tag } : {});

  return (
    <>
      <title>{`${site.blog.title} | ${site.name}`}</title>

      <div className="page-title">
        <div className="container d-lg-flex justify-content-between align-items-center">
          <h1 className="mb-2 mb-lg-0">{site.blog.title}</h1>
          <nav className="breadcrumbs" aria-label="Breadcrumb">
            <ol>
              <li>
                <Link to="/">Home</Link>
              </li>
              <li className="current">{site.blog.title}</li>
            </ol>
          </nav>
        </div>
      </div>

      <section className="blog blog-list section">
        <div className="container">
          {site.blog.intro ? <p className="blog-intro">{site.blog.intro}</p> : null}

          {tags.length > 0 ? (
            <div className="tag-filter" role="group" aria-label="Filter posts by tag">
              <button
                type="button"
                className={`tag-button${selected ? '' : ' active'}`}
                aria-pressed={!selected}
                onClick={() => choose('')}
              >
                All
              </button>
              {tags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className={`tag-button${selected === tag ? ' active' : ''}`}
                  aria-pressed={selected === tag}
                  onClick={() => choose(tag)}
                >
                  {tag}
                </button>
              ))}
            </div>
          ) : null}

          {visible.length === 0 ? (
            <p className="text-center py-4" role="status">
              {selected ? (
                <>
                  No posts are tagged &ldquo;{selected}&rdquo;.{' '}
                  <button type="button" className="link-button" onClick={() => choose('')}>
                    Show all posts
                  </button>
                </>
              ) : (
                'No posts yet.'
              )}
            </p>
          ) : (
            <div className="row gy-4">
              {visible.map((post, i) => (
                <div className="col-lg-4 col-md-6" key={post.slug}>
                  <BlogCard post={post} delay={((i % 3) + 1) * 100} />
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
