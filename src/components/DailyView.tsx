import { useState } from 'react';
import type { DailyRecord } from '../types/weather';
import { getWeatherDisplay } from '../utils/weatherUtils';

interface Props {
  /** 同一月のレコード（1件以上） */
  records: DailyRecord[];
}

const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];

const dateFormat = new Intl.DateTimeFormat('ja-JP', {
  month: 'long', day: 'numeric', weekday: 'short', timeZone: 'UTC',
});

const formatDate = (date: string) => dateFormat.format(new Date(`${date}T00:00:00Z`));

/** 月のカレンダー。選んだ日の詳細を下に表示する（初期値は最新の日） */
export function DailyView({ records }: Props) {
  const [picked, setPicked] = useState('');
  const byDate = new Map(records.map((r) => [r.date, r]));
  const selected = byDate.get(picked) ?? records.reduce((a, b) => (b.date > a.date ? b : a));

  const monthKey = selected.date.slice(0, 7);
  const [year, month] = monthKey.split('-').map(Number);
  const offset = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const length = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const display = getWeatherDisplay(selected.weather_code);

  return (
    <>
      <div className="weekdays" aria-hidden="true">
        {WEEKDAYS.map((d) => <span key={d}>{d}</span>)}
      </div>
      <div className="calendar" role="group" aria-label="日ごとの天気">
        {Array.from({ length: offset }, (_, i) => <span key={`blank-${i}`} />)}
        {Array.from({ length }, (_, i) => {
          const date = `${monthKey}-${String(i + 1).padStart(2, '0')}`;
          const record = byDate.get(date);
          if (!record) {
            return <div key={date} className="day day-empty"><span>{i + 1}</span></div>;
          }
          const { short, label, category } = getWeatherDisplay(record.weather_code);
          return (
            <button
              key={date}
              type="button"
              className={`day wx-${category}`}
              data-testid="daily-card"
              aria-pressed={date === selected.date}
              aria-label={`${formatDate(date)} ${label} 最高${record.t_max.toFixed(1)}℃ 最低${record.t_min.toFixed(1)}℃`}
              onClick={() => setPicked(date)}
            >
              <span className="day-head"><span>{i + 1}</span><span>{short}</span></span>
              <span className="day-max">{record.t_max.toFixed(1)}</span>
              <span className="day-min">{record.t_min.toFixed(1)}</span>
            </button>
          );
        })}
      </div>
      <div className="day-detail" data-testid="day-detail" aria-live="polite">
        <h3>{formatDate(selected.date)} {display.label}</h3>
        <dl className="inline-stats">
          {[
            ['最高', `${selected.t_max.toFixed(1)}℃`],
            ['最低', `${selected.t_min.toFixed(1)}℃`],
            ['平均', `${selected.t_mean.toFixed(1)}℃`],
            ['降水', `${selected.precipitation.toFixed(1)}mm`],
          ].map(([term, value]) => (
            <div key={term}><dt>{term}</dt><dd>{value}</dd></div>
          ))}
        </dl>
      </div>
    </>
  );
}
