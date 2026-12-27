import { useCallback, useEffect, useRef, useState } from 'react';
import BlogCard from './BlogCard.jsx';

// How long one slide takes, how long a card stays still, and how far a finger must move to count as a swipe.
const SLIDE_MS = 500;
const AUTOPLAY_MS = 5000;
const SWIPE_PX = 40;

// Same breakpoints as the old three-column grid: 3 cards from 992px, 2 from 768px, otherwise 1.
const WIDE = '(min-width: 992px)';
const MEDIUM = '(min-width: 768px)';
const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

function cardsPerView() {
  if (window.matchMedia(WIDE).matches) return 3;
  if (window.matchMedia(MEDIUM).matches) return 2;
  return 1;
}

function usePerView() {
  const [perView, setPerView] = useState(cardsPerView);

  useEffect(() => {
    const lists = [window.matchMedia(WIDE), window.matchMedia(MEDIUM)];
    const update = () => setPerView(cardsPerView());
    lists.forEach((list) => list.addEventListener('change', update));
    return () => lists.forEach((list) => list.removeEventListener('change', update));
  }, []);

  return perView;
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(() => window.matchMedia(REDUCED_MOTION).matches);

  useEffect(() => {
    const list = window.matchMedia(REDUCED_MOTION);
    const update = () => setReduced(list.matches);
    list.addEventListener('change', update);
    return () => list.removeEventListener('change', update);
  }, []);

  return reduced;
}

/**
 * The home page cards. When there are more posts than fit on screen they slide round in an endless
 * loop; with fewer posts than that there is nothing to rotate, so they sit in a plain row.
 */
export default function BlogCarousel({ posts }) {
  const perView = usePerView();
  const reduced = usePrefersReducedMotion();

  if (posts.length <= perView) {
    return (
      <div className="row gy-4 justify-content-center">
        {posts.map((post, i) => (
          <div className="col-lg-4 col-md-6" key={post.slug}>
            <BlogCard post={post} delay={((i % 3) + 1) * 100} />
          </div>
        ))}
      </div>
    );
  }

  // Keyed by perView so a resize across a breakpoint starts the track again from the first post.
  return <LoopingTrack key={perView} posts={posts} perView={perView} reduced={reduced} />;
}

function LoopingTrack({ posts, perView, reduced }) {
  const total = posts.length;
  const duration = reduced ? 0 : SLIDE_MS;

  // `offset` is the post at the left edge. It may step one card past either end (onto a copy of the
  // other end) and is then put back in range without animation, which is what makes the loop seamless.
  const [offset, setOffset] = useState(0);
  const [animate, setAnimate] = useState(false);
  const [playing, setPlaying] = useState(!reduced);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [onScreen, setOnScreen] = useState(true);

  const rootRef = useRef(null);
  const busy = useRef(false);
  const settleTimer = useRef(0);
  const frames = useRef([]);
  const swipeStart = useRef(null);

  const wrap = useCallback((n) => ((n % total) + total) % total, [total]);

  const slideTo = useCallback(
    (next) => {
      if (busy.current) return;
      busy.current = true;
      setAnimate(duration > 0);
      setOffset(next);

      settleTimer.current = window.setTimeout(() => {
        setAnimate(false);
        setOffset((n) => wrap(n));
        // Stay locked for two frames so the instant jump is painted before the next slide starts.
        frames.current[0] = window.requestAnimationFrame(() => {
          frames.current[1] = window.requestAnimationFrame(() => {
            busy.current = false;
          });
        });
      }, duration);
    },
    [duration, wrap],
  );

  const step = useCallback((delta) => slideTo(offset + delta), [slideTo, offset]);

  useEffect(
    () => () => {
      window.clearTimeout(settleTimer.current);
      frames.current.forEach((id) => window.cancelAnimationFrame(id));
    },
    [],
  );

  // Only count the carousel as visible while it is on screen, so it does not turn pages unseen.
  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting), { threshold: 0.2 });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const paused = !playing || hovered || focused || !onScreen;
  useEffect(() => {
    if (paused) return undefined;
    const id = window.setInterval(() => step(1), AUTOPLAY_MS);
    return () => window.clearInterval(id);
  }, [paused, step]);

  const current = wrap(offset);

  // Track = copies of the last cards, then every post, then copies of the first cards.
  const slides = [
    ...posts.slice(-perView).map((post, i) => ({ post, clone: true, position: total - perView + i, key: `before-${post.slug}` })),
    ...posts.map((post, i) => ({ post, clone: false, position: i, key: post.slug })),
    ...posts.slice(0, perView).map((post, i) => ({ post, clone: true, position: i, key: `after-${post.slug}` })),
  ];

  const onKeyDown = (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      step(-1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      step(1);
    }
  };

  const onPointerDown = (e) => {
    if (e.pointerType === 'mouse') return;
    swipeStart.current = { x: e.clientX, y: e.clientY };
  };

  const onPointerUp = (e) => {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) >= SWIPE_PX && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1);
  };

  return (
    <div
      ref={rootRef}
      className="blog-carousel"
      style={{ '--per-view': perView }}
      role="region"
      aria-roledescription="carousel"
      aria-label="Latest blog posts"
      onKeyDown={onKeyDown}
      onPointerEnter={(e) => e.pointerType === 'mouse' && setHovered(true)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && setHovered(false)}
      // Only keyboard focus holds the slides still. A mouse click leaves focus on the button, which must not freeze them.
      onFocus={(e) => setFocused(e.target.matches(':focus-visible'))}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false);
      }}
    >
      <div
        className="blog-viewport"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          swipeStart.current = null;
        }}
      >
        <div
          className="blog-track"
          aria-live={playing ? 'off' : 'polite'}
          style={{
            transform: `translateX(-${(offset + perView) * (100 / perView)}%)`,
            transition: animate ? `transform ${duration}ms cubic-bezier(0.22, 0.61, 0.36, 1)` : 'none',
          }}
        >
          {slides.map(({ post, clone, position, key }, index) => {
            const spot = index - perView; // where this slide sits relative to the first real post
            const visible = spot >= offset && spot < offset + perView;
            // Copies and off-screen cards are removed from the tab order, so focus can never scroll the track.
            const hidden = clone || !visible;
            return (
              <div
                className="blog-slide"
                key={key}
                role="group"
                aria-roledescription="slide"
                aria-label={`${position + 1} of ${total}`}
                aria-hidden={hidden || undefined}
                inert={hidden || undefined}
              >
                <BlogCard post={post} animated={false} />
              </div>
            );
          })}
        </div>
      </div>

      <div className="carousel-controls">
        <button type="button" className="carousel-btn" onClick={() => step(-1)} aria-label="Previous post">
          <i className="bi bi-chevron-left" aria-hidden="true" />
        </button>

        <div className="carousel-dots" role="group" aria-label="Choose the first post shown">
          {posts.map((post, i) => (
            <button
              type="button"
              key={post.slug}
              className={i === current ? 'carousel-dot active' : 'carousel-dot'}
              aria-label={`Show post ${i + 1}: ${post.title}`}
              aria-current={i === current ? 'true' : undefined}
              onClick={() => i !== current && slideTo(i)}
            />
          ))}
        </div>

        <button type="button" className="carousel-btn" onClick={() => step(1)} aria-label="Next post">
          <i className="bi bi-chevron-right" aria-hidden="true" />
        </button>

        <button
          type="button"
          className="carousel-btn carousel-toggle"
          onClick={() => setPlaying((value) => !value)}
          aria-label={playing ? 'Pause automatic sliding' : 'Start automatic sliding'}
        >
          <i className={playing ? 'bi bi-pause-fill' : 'bi bi-play-fill'} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
