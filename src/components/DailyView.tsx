import type { DailyRecord } from '../types/weather';
import { getWeatherDisplay } from '../utils/weatherUtils';

interface Props {
  /** 表示する期間のレコード（1か月分を想定） */
  records: DailyRecord[];
}

function tempColor(t: number): string {
  if (t >= 30) return '#ef4444';
  if (t >= 25) return '#f97316';
  if (t >= 18) return '#a16207';
  if (t >= 10) return '#3b82f6';
  return '#0284c7';
}

const dateFormat = new Intl.DateTimeFormat('ja-JP', {
  month: 'long', day: 'numeric', weekday: 'short',
});

export function DailyView({ records }: Props) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 12 }}>
      {[...records].reverse().map((record) => {
        const display = getWeatherDisplay(record.weather_code);
        return (
          <div
            key={record.date}
            className="card"
            data-testid="daily-card"
            style={{ padding: '14px 12px', textAlign: 'center' }}
          >
            <h3 style={{ margin: 0, fontSize: '0.88rem' }}>
              {dateFormat.format(new Date(`${record.date}T00:00:00`))}
            </h3>
            <div style={{ fontSize: '1.8rem', lineHeight: 1.4 }}>{display.icon}</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--c-muted)' }}>{display.label}</div>
            <div style={{ fontWeight: 800 }}>
              <span style={{ color: tempColor(record.t_max) }}>{record.t_max.toFixed(1)}℃</span>
              {' / '}
              <span style={{ color: tempColor(record.t_min) }}>{record.t_min.toFixed(1)}℃</span>
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--c-muted)' }}>
              平均 {record.t_mean.toFixed(1)}℃ · 降水 {record.precipitation.toFixed(1)}mm
            </div>
          </div>
        );
      })}
    </div>
  );
}
