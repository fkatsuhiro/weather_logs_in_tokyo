import { useSyncExternalStore } from 'react';

export const PAGES = {
  map: { label: '地図', tabs: [] },
  daily: { label: '日別', tabs: [] },
  monthly: {
    label: '月別',
    tabs: [
      { id: 'summary', label: '概要' },
      { id: 'chart', label: '気温推移' },
      { id: 'weather', label: '天気の内訳' },
    ],
  },
  stats: {
    label: '統計',
    tabs: [
      { id: 'temp', label: '気温' },
      { id: 'rain', label: '降水' },
      { id: 'table', label: '数値表' },
      { id: 'years', label: '年平均' },
      { id: 'days', label: '日数' },
      { id: 'records', label: '記録' },
      { id: 'weather', label: '天気' },
    ],
  },
} as const;

export type Page = keyof typeof PAGES;
export type MonthlyTab = (typeof PAGES)['monthly']['tabs'][number]['id'];
export type StatsTab = (typeof PAGES)['stats']['tabs'][number]['id'];

export type Route =
  | { page: 'map' | 'daily' }
  | { page: 'monthly'; tab: MonthlyTab }
  | { page: 'stats'; tab: StatsTab };

const pick = <T extends string>(tabs: readonly { id: T }[], id: string | undefined): T =>
  tabs.find((t) => t.id === id)?.id ?? tabs[0].id;

/** 不明なハッシュは地図、不明なタブは先頭のタブにする */
export function parseRoute(hash: string): Route {
  const [page, tab] = hash.replace(/^#\/?/, '').split('/');
  if (page === 'daily') return { page };
  if (page === 'monthly') return { page, tab: pick(PAGES.monthly.tabs, tab) };
  if (page === 'stats') return { page, tab: pick(PAGES.stats.tabs, tab) };
  return { page: 'map' };
}

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

export function useHashRoute(): Route {
  return parseRoute(useSyncExternalStore(subscribe, () => window.location.hash));
}
