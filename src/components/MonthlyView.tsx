import type { WeatherCategory, DailyRecord, DailyStats } from '../types/weather';
import { calcMonthlySummary, computeDailyStats } from '../utils/weatherUtils';
import type { MonthlyTab } from '../utils/route';
import { useSize } from '../utils/useSize';

const CATEGORY_LABEL: Record<WeatherCategory, string> = {
  clear: '快晴', partly_cloudy: '晴れ・曇り', fog: '霧',
  rain: '雨', snow: '雪', thunder: '雷雨', unknown: '不明',
};

const PAD = { top: 10, right: 14, bottom: 22, left: 30 };

const linePath = (pts: [number, number][]) =>
  pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join('');

function TemperatureChart({ data }: { data: DailyStats[] }) {
  const [ref, { width: W, height: H }] = useSize();
  const iW = W - PAD.left - PAD.right;
  const iH = H - PAD.top - PAD.bottom;

  if (data.length === 0) {
    return <p className="status">データなし</p>;
  }

  const allTemps = data.flatMap((d) => [d.min, d.avg, d.max]);
  const rawMin = Math.min(...allTemps);
  const rawMax = Math.max(...allTemps);
  const tMin = Math.floor(rawMin / 5) * 5 - 2;
  const tMax = Math.ceil(rawMax / 5) * 5 + 2;
  const tRange = tMax - tMin || 1;

  const days = data.map((d) => d.day);
  const dMin = Math.min(...days);
  const dMax = Math.max(...days);
  const dRange = Math.max(dMax - dMin, 1);

  const xOf = (day: number) => PAD.left + ((day - dMin) / dRange) * iW;
  const yOf = (temp: number) => PAD.top + (1 - (temp - tMin) / tRange) * iH;

  const points = (key: 'avg' | 'max' | 'min') =>
    data.map((d) => [xOf(d.day), yOf(d[key])] as [number, number]);
  const avgPts = points('avg');
  const rangePath = `${linePath(points('max'))}${linePath(points('min').reverse()).replace(/^M/, 'L')}Z`;

  // Y-axis grid labels at every 5°C
  const gridTemps: number[] = [];
  for (let t = Math.ceil(tMin / 5) * 5; t <= tMax; t += 5) gridTemps.push(t);

  // X軸ラベル: 1日と5日刻み。末尾は直前のラベルと離れている場合のみ
  const labelDays = data
    .map((d) => d.day)
    .filter((day, i) => i === 0 || day % 5 === 0 || (i === data.length - 1 && day % 5 >= 3));

  return (
    <>
      <p className="legend">
        <span><i className="key-line key-accent" />日平均（℃）</span>
        <span><i className="key-area" />最高〜最低</span>
      </p>
      <div className="chart" ref={ref}>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="月間気温グラフ">
          {gridTemps.map((t) => (
            <g key={t}>
              <line x1={PAD.left} y1={yOf(t)} x2={PAD.left + iW} y2={yOf(t)} stroke="var(--c-border)" />
              <text x={PAD.left - 6} y={yOf(t)} textAnchor="end" dominantBaseline="middle">{t}</text>
            </g>
          ))}
          <path d={rangePath} fill="var(--c-accent-soft)" />
          <path d={linePath(avgPts)} fill="none" stroke="var(--c-accent)" strokeWidth="2" />
          {avgPts.map(([cx, cy], i) => (
            <circle key={data[i].date} cx={cx} cy={cy} r="2.5" fill="var(--c-accent)" />
          ))}
          {labelDays.map((day) => (
            <text key={day} x={xOf(day)} y={H - 6} textAnchor="middle">{day}日</text>
          ))}
        </svg>
      </div>
    </>
  );
}

function WeatherDistribution({ counts, total }: { counts: Partial<Record<WeatherCategory, number>>; total: number }) {
  const sorted = (Object.entries(counts) as [WeatherCategory, number][]).sort((a, b) => b[1] - a[1]);

  return (
    <ul className="rows">
      {sorted.map(([cat, count]) => (
        <li key={cat} className={`wx-${cat}`}>
          <div className="row">
            <span>{CATEGORY_LABEL[cat]}</span>
            <span>{count}日</span>
          </div>
          <div className="bar" aria-hidden="true">
            <div style={{ width: `${(count / total) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

interface Props {
  tab: MonthlyTab;
  monthKey: string;
  /** monthKey の月のレコード（1件以上） */
  records: DailyRecord[];
}

export function MonthlyView({ tab, monthKey, records }: Props) {
  const current = calcMonthlySummary(monthKey, records);
  const totalRain = records.reduce((s, r) => s + r.precipitation, 0);
  const title = `${current.year}年${current.month}月`;

  if (tab === 'chart') {
    return (
      <section className="section section-fill">
        <h3>{title}の気温推移</h3>
        <TemperatureChart data={computeDailyStats(records)} />
      </section>
    );
  }

  if (tab === 'weather') {
    return (
      <section className="section" data-testid="monthly-distribution">
        <h3>{title}の天気の内訳</h3>
        <p className="note">各日の「最も荒れた天気」で分類しています。少しの雨でも「雨」になります。</p>
        <WeatherDistribution counts={current.weatherCounts} total={current.dataPoints} />
      </section>
    );
  }

  return (
    <section className="section" data-testid="monthly-card">
      <h3>{title}</h3>
      <p className="note">
        {current.firstDate} 〜 {current.lastDate} · {current.dataPoints}日分のデータ
      </p>
      <dl className="summary">
        {[
          ['平均気温', `${current.avgTemp.toFixed(1)}℃`],
          ['最高気温', `${current.maxTemp.toFixed(1)}℃`],
          ['最低気温', `${current.minTemp.toFixed(1)}℃`],
          ['降水量', `${totalRain.toFixed(1)}mm`],
        ].map(([term, value]) => (
          <div key={term}><dt>{term}</dt><dd>{value}</dd></div>
        ))}
      </dl>
    </section>
  );
}
