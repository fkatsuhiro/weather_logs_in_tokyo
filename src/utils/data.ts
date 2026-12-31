import { useCallback, useEffect, useState } from 'react';
import type { DailyRecord, LatestData, LatestWeather } from '../types/weather';

const TIMEOUT_MS = 15000;

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** "YYYY-MM-DD" かつ実在する日付 */
function isDate(v: unknown): v is string {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v);
}

function isDateTime(v: unknown): v is string {
  if (typeof v !== 'string') return false;
  const [date, time] = v.split('T');
  return isDate(date) && /^([01]\d|2[0-3]):[0-5]\d$/.test(time ?? '');
}

function isDailyRecord(v: unknown): v is DailyRecord {
  return (
    isObject(v) && isDate(v.date) && isNumber(v.weather_code) && isNumber(v.t_max) &&
    isNumber(v.t_min) && isNumber(v.t_mean) && isNumber(v.precipitation)
  );
}

function isLatestWeather(v: unknown): v is LatestWeather {
  return isObject(v) && isDateTime(v.time) && isNumber(v.weather_code) && isNumber(v.temperature);
}

/** 不正なレコードを除外し、日付昇順（同一日は後勝ち）にする */
export function parseDailyRecords(data: unknown): DailyRecord[] {
  if (!Array.isArray(data)) throw new Error('履歴データの形式が不正です');
  const byDate = new Map(data.filter(isDailyRecord).map((r) => [r.date, r]));
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

/** 不正な都市を除外する。updatedAt が不正な場合は空文字 */
export function parseLatest(data: unknown): LatestData {
  if (!isObject(data) || !isObject(data.cities)) throw new Error('最新データの形式が不正です');
  const cities: Record<string, LatestWeather> = {};
  for (const [id, value] of Object.entries(data.cities)) {
    if (isLatestWeather(value)) cities[id] = value;
  }
  return { updatedAt: isDateTime(data.updatedAt) ? data.updatedAt : '', cities };
}

export type AsyncState<T> =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'success'; data: T };

/** path は BASE_URL からの相対パス。parse はモジュールレベルの関数を渡すこと */
function useJson<T>(path: string, parse: (data: unknown) => T) {
  const [attempt, setAttempt] = useState(0);
  const key = `${path}#${attempt}`;
  const [result, setResult] = useState<{ key: string; state: AsyncState<T> } | null>(null);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

    const load = async () => {
      const res = await fetch(`${import.meta.env.BASE_URL}${path}`, { signal: controller.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${path}`);
      return parse(await res.json());
    };

    load()
      .then((data) => {
        if (active) setResult({ key, state: { status: 'success', data } });
      })
      .catch((err: unknown) => {
        if (!active) return;
        console.error('データ読み込みエラー:', err);
        setResult({ key, state: { status: 'error' } });
      })
      .finally(() => clearTimeout(timer));

    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [key, path, parse]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  // 別のキーの結果は返さない（都市切替直後に前の都市のデータを出さない）
  const state: AsyncState<T> = result?.key === key ? result.state : { status: 'loading' };
  return { state, retry };
}

export const useLatest = () => useJson('data/latest.json', parseLatest);

export const useCityHistory = (cityId: string) =>
  useJson(`data/history/${cityId}.json`, parseDailyRecords);
