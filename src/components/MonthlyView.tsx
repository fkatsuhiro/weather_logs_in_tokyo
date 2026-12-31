import { useCallback, useState } from 'react';
import type { WeatherCategory, DailyRecord, DailyStats } from '../types/weather';
import { calcMonthlySummary, computeDailyStats } from '../utils/weatherUtils';

// ── Design tokens ──────────────────────────────────────────────
const CATEGORY_ICON: Record<WeatherCategory, string> = {
  clear: '☀️', partly_cloudy: '🌤️', fog: '🌫️',
  rain: '☔', snow: '❄️', thunder: '⚡', unknown: '❓',
};
const CATEGORY_LABEL: Record<WeatherCategory, string> = {
  clear: '快晴', partly_cloudy: '晴れ・曇り', fog: '霧',
  rain: '雨', snow: '雪', thunder: '雷雨', unknown: '不明',
};
const CATEGORY_COLOR: Record<WeatherCategory, string> = {
  clear: '#f59e0b', partly_cloudy: '#60a5fa', fog: '#94a3b8',
  rain: '#3b82f6', snow: '#93c5fd', thunder: '#8b5cf6', unknown: '#cbd5e1',
};

// ── SVG temperature chart ──────────────────────────────────────
// 幅はコンテナに合わせる（文字が縮小されて読めなくならないように）
const DEFAULT_W = 560, H = 200;
const PAD = { top: 12, right: 18, bottom: 28, left: 40 };
const iH = H - PAD.top - PAD.bottom;

function smoothPath(pts: [number, number][]): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) {
    const p0 = pts[Math.max(0, i - 2)];
    const p1 = pts[i - 1];
    const p2 = pts[i];
    const p3 = pts[Math.min(pts.length - 1, i + 1)];
    const t = 0.35;
    const cp1x = p1[0] + (p2[0] - p0[0]) * t;
    const cp1y = p1[1] + (p2[1] - p0[1]) * t;
    const cp2x = p2[0] - (p3[0] - p1[0]) * t;
    const cp2y = p2[1] - (p3[1] - p1[1]) * t;
    d += ` C ${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}

function useWidth() {
  const [width, setWidth] = useState(DEFAULT_W);
  const ref = useCallback((node: HTMLDivElement | null) => {
    if (!node || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width > 0) setWidth(entry.contentRect.width);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

function TemperatureChart({ data }: { data: DailyStats[] }) {
  const [ref, W] = useWidth();
  const iW = W - PAD.left - PAD.right;

  if (data.length === 0) {
    return <p style={{ textAlign: 'center', color: 'var(--c-muted)', padding: '24px 0' }}>データなし</p>;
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

  const avgPts = data.map((d) => [xOf(d.day), yOf(d.avg)] as [number, number]);
  const maxPts = data.map((d) => [xOf(d.day), yOf(d.max)] as [number, number]);
  const minPtsRev = [...data].reverse().map((d) => [xOf(d.day), yOf(d.min)] as [number, number]);

  const rangePath =
    smoothPath(maxPts) +
    ' ' + smoothPath(minPtsRev).replace(/^M/, 'L') +
    ' Z';

  // Y-axis grid labels at every 5°C
  const gridTemps: number[] = [];
  for (let t = Math.ceil(tMin / 5) * 5; t <= tMax; t += 5) gridTemps.push(t);

  // X軸ラベル: 1日と5日刻み。末尾は直前のラベルと離れている場合のみ
  const labelDays = data
    .map((d) => d.day)
    .filter((day, i) => i === 0 || day % 5 === 0 || (i === data.length - 1 && day % 5 >= 3));

  return (
    <div ref={ref}>
    <div style={{ display: 'flex', gap: 16, fontSize: '0.75rem', color: 'var(--c-muted)', marginBottom: 6 }}>
      <span><span style={{ display: 'inline-block', width: 14, height: 3, background: '#f97316', marginRight: 6, verticalAlign: 'middle' }} />日平均（℃）</span>
      <span><span style={{ display: 'inline-block', width: 14, height: 10, background: 'rgba(96,165,250,0.3)', marginRight: 6, verticalAlign: 'middle' }} />最高〜最低</span>
    </div>
    <svg
      viewBox={`0 0 ${W} ${H}`}
      style={{ width: '100%', display: 'block', overflow: 'visible' }}
      role="img"
      aria-label="月間気温グラフ"
    >
      <defs>
        <linearGradient id="rangeGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#60a5fa" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#60a5fa" stopOpacity="0.04" />
        </linearGradient>
        <linearGradient id="avgGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f97316" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#f97316" stopOpacity="0.01" />
        </linearGradient>
      </defs>

      {/* Grid lines */}
      {gridTemps.map((t) => (
        <g key={t}>
          <line
            x1={PAD.left} y1={yOf(t).toFixed(1)}
            x2={PAD.left + iW} y2={yOf(t).toFixed(1)}
            stroke="#f1f5f9" strokeWidth="1"
          />
          <text
            x={PAD.left - 7} y={yOf(t).toFixed(1)}
            textAnchor="end" dominantBaseline="middle"
            fontSize="11" fill="#94a3b8" fontFamily="inherit"
          >
            {t}
          </text>
        </g>
      ))}

      {/* Min–Max range area */}
      <path d={rangePath} fill="url(#rangeGrad)" />

      {/* Area fill under avg line */}
      <path
        d={smoothPath(avgPts) + ` L ${avgPts.at(-1)![0].toFixed(1)} ${(PAD.top + iH).toFixed(1)} L ${avgPts[0][0].toFixed(1)} ${(PAD.top + iH).toFixed(1)} Z`}
        fill="url(#avgGrad)"
      />

      {/* Avg line */}
      <path d={smoothPath(avgPts)} fill="none" stroke="#f97316" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

      {/* Data dots */}
      {data.map((d) => (
        <circle
          key={d.day}
          cx={xOf(d.day).toFixed(1)} cy={yOf(d.avg).toFixed(1)}
          r="4" fill="#fff" stroke="#f97316" strokeWidth="2.2"
        />
      ))}

      {/* X-axis labels */}
      {labelDays.map((day) => (
        <text
          key={day}
          x={xOf(day).toFixed(1)} y={H - 6}
          textAnchor="middle" fontSize="11" fill="#64748b" fontFamily="inherit"
        >
          {day}日
        </text>
      ))}
    </svg>
    </div>
  );
}

// ── Weather distribution bars ──────────────────────────────────
function WeatherDistribution({ counts, total }: { counts: Partial<Record<WeatherCategory, number>>; total: number }) {
  const sorted = (Object.entries(counts) as [WeatherCategory, number][]).sort((a, b) => b[1] - a[1]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      {sorted.map(([cat, count]) => {
        const pct = Math.round((count / total) * 100);
        return (
          <div key={cat} style={{ display: 'grid', gridTemplateColumns: '120px 1fr 48px', alignItems: 'center', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.85rem' }}>
              <span style={{ fontSize: '1rem' }}>{CATEGORY_ICON[cat]}</span>
              <span style={{ color: 'var(--c-text)', fontWeight: 500 }}>{CATEGORY_LABEL[cat]}</span>
            </div>
            <div style={{ background: '#f1f5f9', borderRadius: 'var(--radius-pill)', height: '8px', overflow: 'hidden' }}>
              <div style={{
                width: `${pct}%`,
                height: '100%',
                background: CATEGORY_COLOR[cat],
                borderRadius: 'var(--radius-pill)',
                transition: 'width 0.6s ease',
              }} />
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--c-muted)', textAlign: 'right', fontWeight: 500 }}>
              {count}日
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────
interface Props {
  monthKey: string;
  /** monthKey の月のレコード（1件以上） */
  records: DailyRecord[];
}

export function MonthlyView({ monthKey, records }: Props) {
  const current = calcMonthlySummary(monthKey, records);
  const totalRain = records.reduce((s, r) => s + r.precipitation, 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Stats header */}
          <div className="card" data-testid="monthly-card" style={{ padding: '22px 24px' }}>
            <div style={{ marginBottom: '18px' }}>
              <h2 style={{ margin: '0 0 4px', fontSize: '1.3rem', fontWeight: 800, letterSpacing: '-0.03em' }}>
                {current.year}年{current.month}月
              </h2>
              <span style={{ fontSize: '0.8rem', color: 'var(--c-muted)' }}>
                {current.firstDate} 〜 {current.lastDate} · {current.dataPoints}日分のデータ · 降水量 {totalRain.toFixed(1)}mm
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '8px' }}>
              {[
                { label: '平均気温', value: current.avgTemp.toFixed(1), color: '#f97316', bg: 'rgba(249,115,22,0.07)' },
                { label: '最高気温', value: current.maxTemp.toFixed(1), color: '#ef4444', bg: 'rgba(239,68,68,0.07)' },
                { label: '最低気温', value: current.minTemp.toFixed(1), color: '#3b82f6', bg: 'rgba(59,130,246,0.07)' },
              ].map(({ label, value, color, bg }) => (
                <div key={label} style={{ background: bg, borderRadius: '12px', padding: '14px 4px', textAlign: 'center' }}>
                  <div style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--c-muted)', marginBottom: '6px' }}>
                    {label}
                  </div>
                  <div style={{ fontSize: 'clamp(1.1rem, 5.5vw, 1.6rem)', fontWeight: 800, color, letterSpacing: '-0.04em', lineHeight: 1 }}>
                    {value}℃
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Temperature chart */}
          <div className="card" style={{ padding: '20px 20px 16px' }}>
            <div className="section-label">気温推移</div>
            <TemperatureChart data={computeDailyStats(records)} />
          </div>

          {/* Weather distribution */}
          <div className="card" data-testid="monthly-distribution" style={{ padding: '20px 24px' }}>
            <div className="section-label">天気の内訳</div>
            <p style={{ margin: '0 0 12px', fontSize: '0.75rem', color: 'var(--c-muted)' }}>各日の「最も荒れた天気」で分類しています。少しの雨でも「雨」になります。</p>
            <WeatherDistribution counts={current.weatherCounts} total={current.dataPoints} />
          </div>
    </div>
  );
}
