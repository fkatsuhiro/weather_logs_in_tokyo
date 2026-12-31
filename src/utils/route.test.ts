import { describe, expect, it } from 'vitest';
import { parseRoute } from './route';

describe('parseRoute', () => {
  it('ページとタブを読み取る', () => {
    expect(parseRoute('#/daily')).toEqual({ page: 'daily' });
    expect(parseRoute('#/monthly/chart')).toEqual({ page: 'monthly', tab: 'chart' });
    expect(parseRoute('#/stats/records')).toEqual({ page: 'stats', tab: 'records' });
  });

  it('空や不明な値は既定値にする', () => {
    expect(parseRoute('')).toEqual({ page: 'map' });
    expect(parseRoute('#/nope')).toEqual({ page: 'map' });
    expect(parseRoute('#/stats/nope')).toEqual({ page: 'stats', tab: 'temp' });
    expect(parseRoute('#/monthly')).toEqual({ page: 'monthly', tab: 'summary' });
  });
});
