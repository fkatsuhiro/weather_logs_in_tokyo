import { useState } from 'react';
import citiesData from './data/cities.json';
import type { City } from './types/weather';
import { useCityHistory, useLatest } from './utils/data';
import { JapanMap } from './components/JapanMap';
import { CityStats } from './components/CityStats';
import { CityHistory } from './components/CityHistory';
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
  const latest = useLatest();
  const history = useCityHistory(cityId);

  const cityName = cities.find((c) => c.id === cityId)?.name ?? '';
  const latestData = latest.state.status === 'success' ? latest.state.data : null;

  return (
    <div style={{ minHeight: '100vh' }}>
      <header style={{
        background: 'linear-gradient(135deg, #38bdf8 0%, #3b82f6 50%, #1d4ed8 100%)',
        color: '#fff',
        padding: '28px 20px',
        textAlign: 'center',
      }}>
        <h1 style={{ margin: 0, fontSize: 'clamp(1.25rem, 6vw, 1.65rem)', fontWeight: 800 }}>☀️ 日本の天気ダッシュボード</h1>
        {latestData?.updatedAt && (
          <p style={{ margin: '8px 0 0', fontSize: '0.85rem' }}>
            最終更新: {latestData.updatedAt.replace('T', ' ')}（JST）
          </p>
        )}
      </header>

      <main style={{
        maxWidth: 820, margin: '0 auto', padding: '24px 16px 48px',
        display: 'flex', flexDirection: 'column', gap: 24,
      }}>
        <section aria-label="最新の天気">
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
        </section>

        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 12 }}>
          <label htmlFor="city-select">都市</label>
          <select id="city-select" className="control" value={cityId} onChange={(e) => setCityId(e.target.value)}>
            {cities.map((city) => (
              <option key={city.id} value={city.id}>{city.name}</option>
            ))}
          </select>
        </div>

        {history.state.status === 'loading' && (
          <p role="status" className="status">{cityName}の履歴を読み込み中...</p>
        )}
        {history.state.status === 'error' && (
          <LoadError message={`${cityName}の履歴を取得できませんでした`} onRetry={history.retry} />
        )}
        {history.state.status === 'success' && (
          <>
            <section aria-label="天気の履歴">
              <h2 style={{ fontSize: '1.2rem' }}>{cityName}の天気履歴</h2>
              <ErrorBoundary key={cityId}>
                <CityHistory records={history.state.data} />
              </ErrorBoundary>
            </section>
            {history.state.data.length > 0 && (
              <section aria-label="統計データ">
                <h2 style={{ fontSize: '1.2rem' }}>{cityName}の統計</h2>
                <ErrorBoundary key={cityId}>
                  <CityStats records={history.state.data} />
                </ErrorBoundary>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}

export default App;
