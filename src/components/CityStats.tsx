import { useState } from 'react';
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
import type { StatsTab } from '../utils/route';
import { useSize } from '../utils/useSize';

const CATEGORY: Record<WeatherCategory, string> = {
  clear: '快晴',
  partly_cloudy: '晴れ・曇り',
  fog: '霧',
  rain: '雨',
  snow: '雪',
  thunder: '雷雨',
  unknown: '不明',
};

const YEARS_PER_PAGE = 8;

const fmt = (v: number | null, digits = 1) => (v === null ? '—' : v.toFixed(digits));

const LEFT = 30;

function useChart() {
  const [ref, { width, height }] = useSize();
  const step = (width - LEFT) / 12;
  const chart = { width, height, step, x: (i: number) => LEFT + step * (i + 0.5) };
  return [ref, chart] as const;
}

function Axis({ ticks, y, chart }: { ticks: number[]; y: (v: number) => number; chart: ReturnType<typeof useChart>[1] }) {
  return (
    <>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={LEFT} x2={chart.width} y1={y(t)} y2={y(t)} stroke="var(--c-border)" />
          <text x={LEFT - 4} y={y(t) + 4} textAnchor="end">{t}</text>
        </g>
      ))}
      {Array.from({ length: 12 }, (_, i) => (
        <text key={i} x={chart.x(i)} y={chart.height - 4} textAnchor="middle">{i + 1}</text>
      ))}
    </>
  );
}

function TemperatureClimate({ months }: { months: MonthClimate[] }) {
  const [ref, chart] = useChart();
  const { x, width: W, height: H } = chart;
  const temps = months.flatMap((m) => [m.meanMax, m.meanMin]).filter((v): v is number => v !== null);
  const lo = Math.floor(Math.min(0, ...temps) / 10) * 10;
  const hi = Math.ceil(Math.max(10, ...temps) / 10) * 10;
  const y = (v: number) => 8 + ((hi - v) / (hi - lo)) * (H - 28);
  const ticks = Array.from({ length: (hi - lo) / 10 + 1 }, (_, i) => lo + i * 10);

  // 色だけに頼らないよう、線種と点の塗りでも区別する
  const series = [
    { key: 'meanMax', label: '最高', color: 'var(--c-hot)', dash: undefined, fill: 'var(--c-hot)', keyClass: 'key-line' },
    { key: 'meanMin', label: '最低', color: 'var(--c-cold)', dash: '5 3', fill: 'var(--c-bg)', keyClass: 'key-line key-dashed' },
  ] as const;

  const summary = months
    .map((m) => `${m.month}月 最高${fmt(m.meanMax)}℃ 最低${fmt(m.meanMin)}℃`)
    .join('、');

  return (
    <>
      <p className="legend">
        {series.map((s) => (
          <span key={s.key}><i className={s.keyClass} />平均{s.label}気温（℃）</span>
        ))}
      </p>
      <div className="chart" ref={ref}>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`月別の平均最高・最低気温。${summary}`}>
          <Axis ticks={ticks} y={y} chart={chart} />
          {series.map(({ key, color, dash, fill }) => (
            <g key={key}>
              {months.map((m, i) => {
                const v = m[key];
                if (v === null) return null;
                const prev = i > 0 ? months[i - 1][key] : null;
                return (
                  <g key={m.month}>
                    {prev !== null && <line x1={x(i - 1)} y1={y(prev)} x2={x(i)} y2={y(v)} stroke={color} strokeWidth={2} strokeDasharray={dash} />}
                    <circle cx={x(i)} cy={y(v)} r={3} fill={fill} stroke={color} />
                  </g>
                );
              })}
            </g>
          ))}
        </svg>
      </div>
    </>
  );
}

function RainClimate({ months }: { months: MonthClimate[] }) {
  const [ref, chart] = useChart();
  const { x, step, width: W, height: H } = chart;
  const max = Math.ceil(Math.max(100, ...months.map((m) => m.precipitation ?? 0)) / 100) * 100;
  const y = (v: number) => 8 + (1 - v / max) * (H - 28);
  const summary = months.map((m) => `${m.month}月 ${fmt(m.precipitation, 0)}mm`).join('、');

  return (
    <div className="chart" ref={ref}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`月別の平均降水量。${summary}`}>
        <Axis ticks={[0, max / 2, max]} y={y} chart={chart} />
        {months.map((m, i) =>
          m.precipitation === null ? null : (
            <rect key={m.month} x={x(i) - step * 0.3} width={step * 0.6} y={y(m.precipitation)} height={y(0) - y(m.precipitation)} rx={3} fill="var(--c-cold)" />
          ),
        )}
      </svg>
    </div>
  );
}

function ClimateTable({ months }: { months: MonthClimate[] }) {
  return (
    <table>
      <thead>
        <tr>{['月', '最高℃', '最低℃', '降水mm'].map((h) => <th key={h} scope="col">{h}</th>)}</tr>
      </thead>
      <tbody>
        {months.map((m) => (
          <tr key={m.month}>
            <th scope="row">{m.month}月</th>
            <td>{fmt(m.meanMax)}</td>
            <td>{fmt(m.meanMin)}</td>
            <td>{fmt(m.precipitation, 0)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** 年が増えても画面に収まるようページ分割する。初期表示は新しい年を含むページ */
function useYearPages(years: YearStats[]) {
  const count = Math.max(1, Math.ceil(years.length / YEARS_PER_PAGE));
  const [back, setBack] = useState(0); // 最新ページから何ページ戻ったか
  const end = years.length - back * YEARS_PER_PAGE;
  const shown = years.slice(Math.max(0, end - YEARS_PER_PAGE), end);
  const pager = count > 1 && (
    <div className="pager">
      <button type="button" className="control" aria-label="前の年" disabled={back === count - 1} onClick={() => setBack(back + 1)}>‹</button>
      <span>{shown[0].year}〜{shown[shown.length - 1].year}年</span>
      <button type="button" className="control" aria-label="次の年" disabled={back === 0} onClick={() => setBack(back - 1)}>›</button>
    </div>
  );
  return { shown, pager };
}

function YearlyTrend({ years }: { years: YearStats[] }) {
  const { shown, pager } = useYearPages(years);
  const full = years.filter((y) => y.complete).map((y) => y.meanTemp);
  // 年ごとの差が見えるよう軸は 0 始まりにしない（注記で明示する）
  const lo = full.length ? Math.floor(Math.min(...full)) - 1 : 0;
  const hi = full.length ? Math.ceil(Math.max(...full)) : 1;

  return (
    <>
      {pager}
      <ul aria-label="年平均気温" className="rows">
        {shown.map((y) => (
          <li key={y.year}>
            <div className="row">
              <span>{y.year}年{!y.complete && `：集計途中（${y.days}/${y.daysInYear}日）`}</span>
              <strong>{y.complete ? `${fmt(y.meanTemp)}℃` : `参考 ${fmt(y.meanTemp)}℃`}</strong>
            </div>
            {y.complete && (
              <div className="bar" aria-hidden="true">
                <div data-testid="trend-bar" style={{ width: `${((y.meanTemp - lo) / (hi - lo)) * 100}%` }} />
              </div>
            )}
          </li>
        ))}
      </ul>
      <p className="note">
        {full.length > 0 && `棒の左端は ${lo}℃、右端は ${hi}℃ です。`}
        集計途中の年は季節が偏るため比較できません。数年分のデータでは長期的な気候の傾向は判断できません。
      </p>
    </>
  );
}

function YearlyDays({ years }: { years: YearStats[] }) {
  const { shown, pager } = useYearPages(years);
  return (
    <>
      {pager}
      <table>
        <thead>
          <tr>{['年', '夏日', '真夏日', '猛暑日', '冬日', '雨の日'].map((h) => <th key={h} scope="col">{h}</th>)}</tr>
        </thead>
        <tbody>
          {shown.map((y) => (
            <tr key={y.year}>
              <th scope="row">{y.year}{!y.complete && '※'}</th>
              {[y.summer, y.hot, y.extremeHot, y.winter, y.rain].map((v, i) => <td key={i}>{v}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="note">
        夏日: 最高25℃以上 / 真夏日: 30℃以上 / 猛暑日: 35℃以上（それぞれ上位の区分を含む）/ 冬日: 最低0℃未満 / 雨の日: 降水1mm以上。
        {years.some((y) => !y.complete) && '※は集計途中の年で、他の年と日数を比較できません。'}
      </p>
    </>
  );
}

function ExtremeList({ records }: { records: DailyRecord[] }) {
  const { hottest, coldest, wettest } = extremeDays(records);
  const extremes = [
    { label: '最も暑い日', day: hottest, value: hottest && `最高 ${fmt(hottest.t_max)}℃` },
    { label: '最も寒い日', day: coldest, value: coldest && `最低 ${fmt(coldest.t_min)}℃` },
    { label: '降水が最も多い日', day: wettest, value: wettest && `${fmt(wettest.precipitation)}mm` },
  ];
  return (
    <ul className="rows">
      {extremes.map(({ label, day, value }) => (
        <li key={label} className="row">
          <span>{label}</span>
          <strong>{day ? `${value}（${day.date}）` : '—'}</strong>
        </li>
      ))}
    </ul>
  );
}

function CategoryList({ records }: { records: DailyRecord[] }) {
  return (
    <>
      <p className="note">各日の「最も荒れた天気」で分類しています。少しの雨でも「雨」になります。</p>
      <ul className="rows">
        {categoryDistribution(records).map(({ category, count, ratio }) => (
          <li key={category} className={`wx-${category}`}>
            <div className="row">
              <span>{CATEGORY[category]}</span>
              <span>{count}日（{(ratio * 100).toFixed(1)}%）</span>
            </div>
            <div className="bar" aria-hidden="true">
              <div style={{ width: `${ratio * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

const PRECIP_NOTE = '降水量は全日そろった月だけで平均しています。気象庁の「平年値」とは異なります。';

function content(tab: StatsTab, data: DailyRecord[]) {
  switch (tab) {
    case 'temp':
      return { title: '月ごとの平年傾向：気温（対象期間の平均）', body: <TemperatureClimate months={monthlyClimatology(data)} /> };
    case 'rain':
      return {
        title: '月ごとの平年傾向：平均月降水量（mm）',
        body: <><RainClimate months={monthlyClimatology(data)} /><p className="note">{PRECIP_NOTE}</p></>,
      };
    case 'table':
      return {
        title: '月ごとの平年傾向：数値',
        body: <><ClimateTable months={monthlyClimatology(data)} /><p className="note">{PRECIP_NOTE}</p></>,
      };
    case 'years':
      return { title: '年平均気温の推移', body: <YearlyTrend years={yearlyStats(data)} /> };
    case 'days':
      return { title: '年ごとの日数', body: <YearlyDays years={yearlyStats(data)} /> };
    case 'records':
      return { title: '期間内の記録', body: <ExtremeList records={data} /> };
    case 'weather':
      return { title: '天気の割合（日数）', body: <CategoryList records={data} /> };
  }
}

export function CityStats({ records, tab }: { records: DailyRecord[]; tab: StatsTab }) {
  const data = validRecords(records);

  if (data.length === 0) {
    return (
      <p data-testid="city-stats" className="status">
        統計データがありません
      </p>
    );
  }

  const excluded = records.length - data.length;
  const { title, body } = content(tab, data);

  return (
    <div data-testid="city-stats" className="stats">
      <p className="note">
        対象期間: {data[0].date} 〜 {data[data.length - 1].date}（{data.length}日分
        {excluded > 0 && `、欠測 ${excluded}日を除外`}）。
        数値は気象モデルの再解析値で、気象庁の観測値ではありません。
      </p>
      <section className="section section-fill">
        <h3>{title}</h3>
        {body}
      </section>
    </div>
  );
}
