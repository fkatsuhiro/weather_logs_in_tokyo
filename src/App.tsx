import { useLayoutEffect, useRef, useState } from 'react';
import citiesData from './data/cities.json';
import type { City } from './types/weather';
import { useCityHistory, useLatest } from './utils/data';
import { PAGES, useHashRoute, type Page } from './utils/route';
import { JapanMap } from './components/JapanMap';
import { CityStats } from './components/CityStats';
import { CityHistory } from './components/CityHistory';
import { SubNav } from './components/SubNav';
import { ErrorBoundary } from './components/ErrorBoundary';

const cities: City[] = citiesData;
const DEFAULT_CITY = 'tokyo';

function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="status">
      <p>{message}</p>
      <button type="button" className="control" onClick={onRetry}>再読み込み</button>
    </div>
  );
}

function App() {
  const [cityId, setCityId] = useState(DEFAULT_CITY);
  const [month, setMonth] = useState('');
  const route = useHashRoute();
  const latest = useLatest();
  const history = useCityHistory(cityId);

  const cityName = cities.find((c) => c.id === cityId)?.name ?? '';
  const latestData = latest.state.status === 'success' ? latest.state.data : null;
  const pageKey = `${route.page}/${'tab' in route ? route.tab : ''}`;
  const heading = {
    map: '最新の天気',
    daily: `${cityName}の天気履歴`,
    monthly: `${cityName}の月別サマリー`,
    stats: `${cityName}の統計`,
  }[route.page];

  // ページを移ったら本文のスクロール位置（小画面の代替表示）を先頭に戻す
  const mainRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (mainRef.current) mainRef.current.scrollTop = 0;
  }, [pageKey]);

  return (
    <div className="app">
      <header className="header">
        <h1>日本の天気ダッシュボード</h1>
        <label className="city">
          都市
          <select className="control" value={cityId} onChange={(e) => setCityId(e.target.value)}>
            {cities.map((city) => (
              <option key={city.id} value={city.id}>{city.name}</option>
            ))}
          </select>
        </label>
        {latestData?.updatedAt && (
          <p className="updated">最終更新: {latestData.updatedAt.replace('T', ' ')}（JST）</p>
        )}
      </header>

      <nav className="nav" aria-label="ページ">
        {(Object.keys(PAGES) as Page[]).map((page) => (
          <a key={page} href={`#/${page}`} aria-current={page === route.page ? 'page' : undefined}>
            {PAGES[page].label}
          </a>
        ))}
      </nav>

      <main ref={mainRef}>
        <div className="page">
          <h2 className="visually-hidden">{heading}</h2>
          {'tab' in route && <SubNav page={route.page} current={route.tab} />}

          {route.page === 'map' && (
            <>
              {latest.state.status === 'loading' && <p role="status" className="status">最新の天気を読み込み中...</p>}
              {latest.state.status === 'error' && (
                <LoadError message="最新の天気を取得できませんでした" onRetry={latest.retry} />
              )}
              <ErrorBoundary>
                <JapanMap
                  cities={cities}
                  latest={latestData?.cities ?? {}}
                  selectedId={cityId}
                  onSelect={setCityId}
                />
              </ErrorBoundary>
            </>
          )}

          {route.page !== 'map' && (
            <>
              {history.state.status === 'loading' && (
                <p role="status" className="status">{cityName}の履歴を読み込み中...</p>
              )}
              {history.state.status === 'error' && (
                <LoadError message={`${cityName}の履歴を取得できませんでした`} onRetry={history.retry} />
              )}
              {history.state.status === 'success' && (
                <ErrorBoundary key={`${cityId}/${pageKey}`}>
                  {route.page === 'stats' && history.state.data.length > 0 ? (
                    <CityStats records={history.state.data} tab={route.tab} />
                  ) : (
                    <CityHistory
                      records={history.state.data}
                      view={route.page === 'monthly' ? route.tab : 'daily'}
                      selectedMonth={month}
                      onSelectMonth={setMonth}
                    />
                  )}
                </ErrorBoundary>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}

export default App;
