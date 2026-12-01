import { Link, useParams } from 'react-router-dom';
import { FAQ_ENTRIES, FaqAnswer, FaqProvenance } from '../components/FAQ';
import { faqHasOwnPage, faqPath } from '../lib/faq';
import NotFound from './NotFound';

/** One page per long FAQ answer (2026-12 SEO plan PR3); short answers stay on /faq/ only. */
export default function FaqQuestion() {
  const { id } = useParams<{ id: string }>();
  const item = FAQ_ENTRIES.find((f) => f.id === id);
  if (!item || !faqHasOwnPage(item)) return <NotFound />;
  const others = FAQ_ENTRIES.filter((f) => f.id !== item.id);

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <nav className="text-xs text-content-muted">
        <Link to="/faq/">常見問答</Link> / 本題
      </nav>
      <article className="card">
        <h1 className="text-xl font-semibold text-content-primary">{item.q}</h1>
        <FaqAnswer item={item} />
        <FaqProvenance item={item} />
      </article>
      <section className="space-y-2">
        <h2 className="text-sm font-semibold text-content-primary">其他問題</h2>
        <ul className="space-y-1.5 text-sm">
          {others.map((f) => (
            <li key={f.id}>
              <Link to={faqPath(f)}>{f.q}</Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
