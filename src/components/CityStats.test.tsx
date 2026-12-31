import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { CityStats } from './CityStats';
import type { DailyRecord } from '../types/weather';

function range(from: string, to: string): DailyRecord[] {
  const out: DailyRecord[] = [];
  for (let t = Date.parse(from); t <= Date.parse(to); t += 86_400_000) {
    out.push({
      date: new Date(t).toISOString().slice(0, 10),
      weather_code: 0, t_max: 26, t_min: 10, t_mean: 18, precipitation: 2,
    });
  }
  return out;
}

describe('CityStats', () => {
  it('空データではメッセージを表示する', () => {
    render(<CityStats records={[]} />);
    expect(screen.getByTestId('city-stats')).toHaveTextContent('統計データがありません');
  });

  it('再解析値であることと期間を示す', () => {
    render(<CityStats records={range('2021-01-01', '2021-12-31')} />);
    const root = screen.getByTestId('city-stats');
    expect(root).toHaveTextContent('気象庁の観測値ではありません');
    expect(root).toHaveTextContent('2021-01-01 〜 2021-12-31');
  });

  it('途中の年は集計途中と明示し、年平均の棒を描かない', () => {
    render(<CityStats records={range('2021-01-01', '2022-03-01')} />);
    const trend = screen.getByRole('list', { name: '年平均気温' });
    const [full, partial] = within(trend).getAllByRole('listitem');
    expect(full).not.toHaveTextContent('集計途中');
    expect(partial).toHaveTextContent('集計途中（60/365日）');
    expect(within(trend).getAllByTestId('trend-bar')).toHaveLength(1);
    expect(screen.getByRole('rowheader', { name: '2022※' })).toBeInTheDocument();
  });

  it('グラフにアクセシブルな名前がある', () => {
    render(<CityStats records={range('2021-01-01', '2021-01-31')} />);
    expect(screen.getByRole('img', { name: /月別の平均最高・最低気温/ })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /月別の平均降水量/ })).toBeInTheDocument();
  });
});
