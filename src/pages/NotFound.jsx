import { Link } from 'react-router-dom';
import { site } from '../lib/content.js';

export default function NotFound() {
  return (
    <section className="section not-found">
      <title>{`Page not found | ${site.name}`}</title>
      <div className="container text-center py-5">
        <h1>Page not found</h1>
        <p className="mb-4">There is nothing at this address.</p>
        <Link to="/" className="btn-pill">
          Back to home
        </Link>
      </div>
    </section>
  );
}
