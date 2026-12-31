import { PAGES } from '../utils/route';

export function SubNav({ page, current }: { page: 'monthly' | 'stats'; current: string }) {
  return (
    <nav className="subnav" aria-label={`${PAGES[page].label}の表示切替`}>
      {PAGES[page].tabs.map((tab) => (
        <a key={tab.id} href={`#/${page}/${tab.id}`} aria-current={tab.id === current ? 'page' : undefined}>
          {tab.label}
        </a>
      ))}
    </nav>
  );
}
