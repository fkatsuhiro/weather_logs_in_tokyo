import { useMemo } from 'react';
import type { DailyRecord } from '../types/weather';
import { groupByMonth } from '../utils/weatherUtils';
import type { MonthlyTab } from '../utils/route';
import { DailyView } from './DailyView';
import { MonthlyView } from './MonthlyView';

interface Props {
  records: DailyRecord[];
  view: 'daily' | MonthlyTab;
  /** "YYYY-MM"。該当する月がなければ最新の月を表示する */
  selectedMonth: string;
  onSelectMonth: (month: string) => void;
}

export function CityHistory({ records, view, selectedMonth, onSelectMonth }: Props) {
  const byMonth = useMemo(() => groupByMonth(records), [records]);
  // 新しい月が先
  const months = useMemo(() => Object.keys(byMonth).sort().reverse(), [byMonth]);

  if (months.length === 0) {
    return <p className="status">表示できる履歴データがありません</p>;
  }

  const month = months.includes(selectedMonth) ? selectedMonth : months[0];
  const index = months.indexOf(month);

  return (
    <>
      <div className="pager">
        <button
          type="button" className="control" aria-label="前の月"
          disabled={index === months.length - 1}
          onClick={() => onSelectMonth(months[index + 1])}
        >
          ‹
        </button>
        <select
          className="control" aria-label="表示する月" value={month}
          onChange={(e) => onSelectMonth(e.target.value)}
        >
          {months.map((key) => (
            <option key={key} value={key}>
              {key.slice(0, 4)}年{Number(key.slice(5))}月
            </option>
          ))}
        </select>
        <button
          type="button" className="control" aria-label="次の月"
          disabled={index === 0}
          onClick={() => onSelectMonth(months[index - 1])}
        >
          ›
        </button>
      </div>

      {view === 'daily' ? (
        <DailyView key={month} records={byMonth[month]} />
      ) : (
        <MonthlyView tab={view} monthKey={month} records={byMonth[month]} />
      )}
    </>
  );
}
