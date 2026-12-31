import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';

vi.mock('./components/JapanMap', () => ({
  JapanMap: ({ latest }: { latest: Record<string, unknown> }) => (
    <div data-testid="map">{Object.keys(latest).join(',')}</div>
  ),
}));
vi.mock('./components/CityStats', () => ({
  CityStats: ({ records }: { records: unknown[] }) => <div data-testid="stats">{records.length}</div>,
}));

const record = (date: string, t_max = 10) => ({
  date, weather_code: 0, t_max, t_min: 1, t_mean: 5, precipitation: 0,
});
const LATEST = {
  updatedAt: '2026-12-31T09:00',
  cities: { tokyo: { time: '2026-12-31T09:00', weather_code: 0, temperature: 8 } },
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

type Handler = () => Response | Promise<Response>;
let routes: Record<string, Handler>;
const fetchMock = vi.fn((url: string) => {
  const key = Object.keys(routes).find((k) => url.endsWith(k));
  return Promise.resolve(key ? routes[key]() : json(null, 404));
});

beforeEach(() => {
  fetchMock.mockClear();
  window.location.hash = '#/daily';
  vi.stubGlobal('fetch', fetchMock);
  vi.spyOn(console, 'error').mockImplementation(() => {});
  routes = {
    'latest.json': () => json(LATEST),
    'tokyo.json': () => json([record('2026-11-30'), record('2026-12-01'), record('2026-12-02')]),
  };
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('App', () => {
  const go = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
    await user.click(screen.getByRole('link', { name }));
    await waitFor(() => expect(screen.getByRole('link', { name })).toHaveAttribute('aria-current', 'page'));
  };

  it('読み込み中を表示し、その後最新月の履歴と統計を表示する', async () => {
    render(<App />);
    expect(screen.getByText('東京の履歴を読み込み中...')).toBeInTheDocument();
    expect(await screen.findAllByTestId('daily-card')).toHaveLength(2);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    const user = userEvent.setup();
    await go(user, '統計');
    expect(screen.getByTestId('stats')).toHaveTextContent('3');
    await go(user, '地図');
    expect(screen.getByTestId('map')).toHaveTextContent('tokyo');
    expect(screen.getByText(/最終更新: 2026-12-31 09:00/)).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('選択した都市の履歴だけを取得する', async () => {
    render(<App />);
    await screen.findAllByTestId('daily-card');
    const urls = fetchMock.mock.calls.map(([url]) => url);
    expect(urls.filter((u) => u.includes('history'))).toEqual([expect.stringContaining('tokyo.json')]);
  });

  it('月の切替と月別サマリー', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findAllByTestId('daily-card');
    await user.click(screen.getByRole('button', { name: '前の月' }));
    expect(screen.getAllByTestId('daily-card')).toHaveLength(1);
    await go(user, '月別');
    expect(screen.getByTestId('monthly-card')).toHaveTextContent('2026年11月');
    expect(screen.queryByTestId('daily-card')).not.toBeInTheDocument();
    await go(user, '天気の内訳');
    expect(screen.getByTestId('monthly-distribution')).toHaveTextContent('1日');
  });

  it('日を選ぶと詳細が切り替わる', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findAllByTestId('daily-card');
    expect(screen.getByTestId('day-detail')).toHaveTextContent('12月2日');
    await user.click(screen.getByRole('button', { name: /^12月1日/ }));
    expect(screen.getByTestId('day-detail')).toHaveTextContent('12月1日');
  });

  it('取得失敗はエラー表示し、再読み込みできる', async () => {
    const user = userEvent.setup();
    const ok = routes['tokyo.json'];
    routes['tokyo.json'] = () => json(null, 500);
    routes['latest.json'] = () => new Response('<!doctype html>');
    render(<App />);
    expect(await screen.findByText('東京の履歴を取得できませんでした')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    routes['tokyo.json'] = ok;
    const alert = screen.getByText('東京の履歴を取得できませんでした').parentElement!;
    await user.click(within(alert).getByRole('button', { name: '再読み込み' }));
    expect(await screen.findAllByTestId('daily-card')).toHaveLength(2);
    await go(user, '地図');
    expect(screen.getByText('最新の天気を取得できませんでした')).toBeInTheDocument();
  });

  it('不正レコードは除外する', async () => {
    routes['tokyo.json'] = () =>
      json([{ date: 'null', weather_code: null, temperature: null }, record('2026-12-01'), null]);
    render(<App />);
    expect(await screen.findAllByTestId('daily-card')).toHaveLength(1);
  });

  it('有効なレコードがない場合は空の表示になる', async () => {
    routes['tokyo.json'] = () => json([{ date: 'null' }]);
    render(<App />);
    expect(await screen.findByText('表示できる履歴データがありません')).toBeInTheDocument();
    window.location.hash = '#/stats';
    expect(await screen.findByRole('link', { name: '数値表' })).toBeInTheDocument();
    expect(screen.queryByTestId('stats')).not.toBeInTheDocument();
  });

  it('都市を素早く切り替えても古いデータを表示しない', async () => {
    let resolveSlow!: (r: Response) => void;
    routes['osaka.json'] = () => new Promise<Response>((r) => { resolveSlow = r; });
    routes['naha.json'] = () => json([record('2026-12-01', 25)]);
    const user = userEvent.setup();
    render(<App />);
    await screen.findAllByTestId('daily-card');

    const select = screen.getByLabelText('都市');
    await user.selectOptions(select, 'osaka');
    expect(screen.queryByTestId('daily-card')).not.toBeInTheDocument();
    expect(screen.getByText('大阪の履歴を読み込み中...')).toBeInTheDocument();

    await user.selectOptions(select, 'naha');
    expect(await screen.findByTestId('day-detail')).toHaveTextContent('25.0℃');
    await act(async () => resolveSlow(json([record('2026-12-01', 33)])));
    expect(screen.getByTestId('day-detail')).toHaveTextContent('25.0℃');
    expect(screen.getByTestId('day-detail')).not.toHaveTextContent('33.0℃');
  });
});
