import type { CSSProperties } from 'react';
import type { DailyRecord, WeatherCategory } from '../types/weather';
import {
  categoryDistribution,
  extremeDays,
  monthlyClimatology,
  validRecords,
  yearlyStats,
  type MonthClimate,
  type YearStats,
} from '../utils/statistics';

const CATEGORY: Record<WeatherCategory, { label: string; color: string }> = {
  clear: { label: '快晴', color: 'var(--c-warm)' },
  partly_cloudy: { label: '晴れ・曇り', color: 'var(--c-sky)' },
  fog: { label: '霧', color: 'var(--c-muted)' },
  rain: { label: '雨', color: 'var(--c-primary-dark)' },
  snow: { label: '雪', color: 'var(--c-cold)' },
  thunder: { label: '雷雨', color: 'var(--c-hot)' },
  unknown: { label: '不明', color: 'var(--c-border)' },
};

const card: CSSProperties = { padding: '18px 16px', textAlign: 'left' };
const note: CSSProperties = { margin: '8px 0 0', fontSize: '0.75rem', color: 'var(--c-muted)' };
const list: CSSProperties = { listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 };
const table: CSSProperties = { width: '100%', borderCollapse: 'collapse', fontSize: '0.75rem', textAlign: 'right' };
const cell: CSSProperties = { padding: '5px 2px', borderBottom: '1px solid var(--c-border)' };
const row: CSSProperties = { display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 4, fontSize: '0.82rem' };

const fmt = (v: number | null, digits = 1) => (v === null ? '—' : v.toFixed(digits));

// 360px 幅でも文字が潰れないよう、viewBox は実表示幅に近い値にする
const W = 320;
const H = 150;
const LEFT = 30;
const STEP = (W - LEFT) / 12;
const x = (i: number) => LEFT + STEP * (i + 0.5);

function Axis({ ticks, y }: { ticks: number[]; y: (v: number) => number }) {
  return (
    <>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={LEFT} x2={W} y1={y(t)} y2={y(t)} stroke="var(--c-border)" />
          <text x={LEFT - 4} y={y(t) + 3} textAnchor="end" fontSize={10} fill="var(--c-muted)">{t}</text>
        </g>
      ))}
      {Array.from({ length: 12 }, (_, i) => (
        <text key={i} x={x(i)} y={H - 4} textAnchor="middle" fontSize={10} fill="var(--c-muted)">{i + 1}</text>
      ))}
    </>
  );
}

function ClimateCharts({ months }: { months: MonthClimate[] }) {
  const temps = months.flatMap((m) => [m.meanMax, m.meanMin]).filter((v): v is number => v !== null);
  const lo = Math.floor(Math.min(0, ...temps) / 10) * 10;
  const hi = Math.ceil(Math.max(10, ...temps) / 10) * 10;
  const yTemp = (v: number) => 8 + ((hi - v) / (hi - lo)) * (H - 28);
  const tempTicks = Array.from({ length: (hi - lo) / 10 + 1 }, (_, i) => lo + i * 10);

  const rainMax = Math.ceil(Math.max(100, ...months.map((m) => m.precipitation ?? 0)) / 100) * 100;
  const yRain = (v: number) => 8 + (1 - v / rainMax) * (H - 28);

  const series = [
    { key: 'meanMax', label: '最高', color: 'var(--c-hot)' },
    { key: 'meanMin', label: '最低', color: 'var(--c-primary)' },
  ] as const;

  const tempSummary = months
    .map((m) => `${m.month}月 最高${fmt(m.meanMax)}℃ 最低${fmt(m.meanMin)}℃`)
    .join('、');
  const rainSummary = months.map((m) => `${m.month}月 ${fmt(m.precipitation, 0)}mm`).join('、');

  return (
    <>
      <div style={{ fontSize: '0.75rem', display: 'flex', gap: 12 }}>
        {series.map((s) => (
          <span key={s.key}><span aria-hidden style={{ color: s.color }}>●</span> 平均{s.label}気温（℃）</span>
        ))}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`月別の平均最高・最低気温。${tempSummary}`}>
        <Axis ticks={tempTicks} y={yTemp} />
        {series.map(({ key, color }) => (
          <g key={key}>
            {months.map((m, i) => {
              const v = m[key];
              if (v === null) return null;
              const prev = i > 0 ? months[i - 1][key] : null;
              return (
                <g key={m.month}>
                  {prev !== null && <line x1={x(i - 1)} y1={yTemp(prev)} x2={x(i)} y2={yTemp(v)} stroke={color} strokeWidth={2} />}
                  <circle cx={x(i)} cy={yTemp(v)} r={2.5} fill={color} />
                </g>
              );
            })}
          </g>
        ))}
      </svg>

      <div style={{ fontSize: '0.75rem', marginTop: 8 }}>平均月降水量（mm）</div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`月別の平均降水量。${rainSummary}`}>
        <Axis ticks={[0, rainMax / 2, rainMax]} y={yRain} />
        {months.map((m, i) =>
          m.precipitation === null ? null : (
            <rect key={m.month} x={x(i) - STEP * 0.32} width={STEP * 0.64} y={yRain(m.precipitation)} height={yRain(0) - yRain(m.precipitation)} rx={2} fill="var(--c-sky)" />
          ),
        )}
      </svg>

      <details style={{ fontSize: '0.8rem' }}>
        <summary>数値を表で見る</summary>
        <table style={table}>
          <thead>
            <tr>{['月', '最高℃', '最低℃', '降水mm'].map((h) => <th key={h} scope="col" style={cell}>{h}</th>)}</tr>
          </thead>
          <tbody>
            {months.map((m) => (
              <tr key={m.month}>
                <th scope="row" style={cell}>{m.month}月</th>
                <td style={cell}>{fmt(m.meanMax)}</td>
                <td style={cell}>{fmt(m.meanMin)}</td>
                <td style={cell}>{fmt(m.precipitation, 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
}

function YearlyTrend({ years }: { years: YearStats[] }) {
  const full = years.filter((y) => y.complete).map((y) => y.meanTemp);
  // 年ごとの差が見えるよう軸は 0 始まりにしない（注記で明示する）
  const lo = full.length ? Math.floor(Math.min(...full)) - 1 : 0;
  const hi = full.length ? Math.ceil(Math.max(...full)) : 1;

  return (
    <>
      <ul aria-label="年平均気温" style={list}>
        {years.map((y) => (
          <li key={y.year}>
            <div style={row}>
              <span>{y.year}年{!y.complete && `：集計途中（${y.days}/${y.daysInYear}日）`}</span>
              <strong>{y.complete ? `${fmt(y.meanTemp)}℃` : `参考 ${fmt(y.meanTemp)}℃`}</strong>
            </div>
            {y.complete && (
              <div aria-hidden style={{ height: 8, borderRadius: 4, background: 'var(--c-border)' }}>
                <div data-testid="trend-bar" style={{ width: `${((y.meanTemp - lo) / (hi - lo)) * 100}%`, height: '100%', borderRadius: 4, background: 'var(--c-warm)' }} />
              </div>
            )}
          </li>
        ))}
      </ul>
      <p style={note}>
        {full.length > 0 && `棒の左端は ${lo}℃、右端は ${hi}℃ です。`}
        集計途中の年は季節が偏るため比較できません。数年分のデータでは長期的な気候の傾向は判断できません。
      </p>
    </>
  );
}

export function CityStats({ records }: { records: DailyRecord[] }) {
  const data = validRecords(records);

  if (data.length === 0) {
    return (
      <div data-testid="city-stats" className="card" style={{ ...card, color: 'var(--c-muted)', textAlign: 'center' }}>
        統計データがありません
      </div>
    );
  }

  const years = yearlyStats(data);
  const { hottest, coldest, wettest } = extremeDays(data);
  const extremes = [
    { label: '最も暑い日', day: hottest, value: hottest && `最高 ${fmt(hottest.t_max)}℃` },
    { label: '最も寒い日', day: coldest, value: coldest && `最低 ${fmt(coldest.t_min)}℃` },
    { label: '降水が最も多い日', day: wettest, value: wettest && `${fmt(wettest.precipitation)}mm` },
  ];
  const excluded = records.length - data.length;

  return (
    <div data-testid="city-stats" style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
      <p style={{ ...note, margin: 0, textAlign: 'left' }}>
        対象期間: {data[0].date} 〜 {data[data.length - 1].date}（{data.length}日分
        {excluded > 0 && `、欠測 ${excluded}日を除外`}）。
        数値は気象モデルの再解析値で、気象庁の観測値ではありません。
      </p>

      <section className="card" style={card}>
        <h3 className="section-label">月ごとの平年傾向（対象期間の平均）</h3>
        <ClimateCharts months={monthlyClimatology(data)} />
        <p style={note}>降水量は全日そろった月だけで平均しています。気象庁の「平年値」とは異なります。</p>
      </section>

      <section className="card" style={card}>
        <h3 className="section-label">年平均気温の推移</h3>
        <YearlyTrend years={years} />
      </section>

      <section className="card" style={card}>
        <h3 className="section-label">年ごとの日数</h3>
        <table style={table}>
          <thead>
            <tr>{['年', '夏日', '真夏日', '猛暑日', '冬日', '雨の日'].map((h) => <th key={h} scope="col" style={cell}>{h}</th>)}</tr>
          </thead>
          <tbody>
            {years.map((y) => (
              <tr key={y.year}>
                <th scope="row" style={cell}>{y.year}{!y.complete && '※'}</th>
                {[y.summer, y.hot, y.extremeHot, y.winter, y.rain].map((v, i) => <td key={i} style={cell}>{v}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
        <p style={note}>
          夏日: 最高25℃以上 / 真夏日: 30℃以上 / 猛暑日: 35℃以上（それぞれ上位の区分を含む）/ 冬日: 最低0℃未満 / 雨の日: 降水1mm以上。
          {years.some((y) => !y.complete) && '※は集計途中の年で、他の年と日数を比較できません。'}
        </p>
      </section>

      <section className="card" style={card}>
        <h3 className="section-label">期間内の記録</h3>
        <ul style={list}>
          {extremes.map(({ label, day, value }) => (
            <li key={label} style={row}>
              <span>{label}</span>
              <strong>{day ? `${value}（${day.date}）` : '—'}</strong>
            </li>
          ))}
        </ul>
      </section>

      <section className="card" style={card}>
        <h3 className="section-label">天気の割合（日数）</h3>
        <p style={{ margin: '0 0 12px', fontSize: '0.75rem', color: 'var(--c-muted)' }}>各日の「最も荒れた天気」で分類しています。少しの雨でも「雨」になります。</p>
        <ul style={list}>
          {categoryDistribution(data).map(({ category, count, ratio }) => (
            <li key={category}>
              <div style={row}>
                <span>{CATEGORY[category].label}</span>
                <span>{count}日（{(ratio * 100).toFixed(1)}%）</span>
              </div>
              <div aria-hidden style={{ height: 8, borderRadius: 4, background: 'var(--c-border)' }}>
                <div style={{ width: `${ratio * 100}%`, height: '100%', borderRadius: 4, background: CATEGORY[category].color }} />
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
