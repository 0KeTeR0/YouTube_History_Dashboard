/** Top bar (D-41): the pages of 01 §1, and the search of a video or a channel by name (results in the panel). */
import { useState } from 'preact/hooks';
import { PAGE_INFO } from '../pages/pages.ts';
import { useAppState } from '../state/context.ts';
import { formatRoute } from '../state/route.ts';

export function TopBar() {
  const state = useAppState();
  const page = state.route.value.page;
  const [query, setQuery] = useState('');
  return (
    <div class="topbar">
      <nav aria-label="Pages">
        {PAGE_INFO.map((info) => (
          <a
            key={info.id}
            href={formatRoute({ page: info.id, panel: [] })}
            aria-current={info.id === page ? 'page' : undefined}
            onClick={(event) => {
              event.preventDefault();
              state.goTo(info.id);
            }}
          >
            {info.tab}
            {info.phase === null ? null : <span class="phase">{info.phase}</span>}
          </a>
        ))}
      </nav>
      <form
        class="search"
        onSubmit={(event) => {
          event.preventDefault();
          if (query.trim() !== '') state.openPanel({ kind: 'search', query: query.trim() });
        }}
      >
        <input
          type="search"
          aria-label="Chercher une vidéo ou une chaîne"
          placeholder="Chercher une vidéo ou une chaîne"
          value={query}
          onInput={(event) => setQuery(event.currentTarget.value)}
        />
      </form>
    </div>
  );
}
