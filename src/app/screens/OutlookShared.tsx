// The free remedies of content/remedies.json as things to do.
import remedies from '../../content/remedies.json';
import type { TodoItem } from '../components/TodoList';
import type { Lang } from '../types';

/** Free remedies (content/remedies.json) as to-do items. */
export function remedyItems(ids: string[], lang: Lang): TodoItem[] {
  return ids.map((id) => remedies.items.find((r) => r.id === id)).filter((r): r is (typeof remedies.items)[number] => !!r).map((r) => {
    const when = (r as { when?: { te: string; en: string } }).when;
    return { id: r.id, text: lang === 'te' ? r.te : r.en, when: when ? (lang === 'te' ? when.te : when.en) : undefined, free: r.free };
  });
}
