import { useMemo, useState } from 'react';
import type { DailyRecord, ViewMode } from '../types/weather';
import { groupByMonth } from '../utils/weatherUtils';
import { ViewToggle } from './ViewToggle';
import { DailyView } from './DailyView';
import { MonthlyView } from './MonthlyView';

export function CityHistory({ records }: { records: DailyRecord[] }) {
  const [viewMode, setViewMode] = useState<ViewMode>('daily');
  const [selectedMonth, setSelectedMonth] = useState('');
  const byMonth = useMemo(() => groupByMonth(records), [records]);
  // 新しい月が先
  const months = useMemo(() => Object.keys(byMonth).sort().reverse(), [byMonth]);

  if (months.length === 0) {
    return <p className="status">表示できる履歴データがありません</p>;
  }

  const month = months.includes(selectedMonth) ? selectedMonth : months[0];
  const index = months.indexOf(month);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between', alignItems: 'center' }}>
        <ViewToggle mode={viewMode} onChange={setViewMode} />
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button" className="control" aria-label="前の月"
            disabled={index === months.length - 1}
            onClick={() => setSelectedMonth(months[index + 1])}
          >
            ‹
          </button>
          <select
            className="control" aria-label="表示する月" value={month}
            onChange={(e) => setSelectedMonth(e.target.value)}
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
            onClick={() => setSelectedMonth(months[index - 1])}
          >
            ›
          </button>
        </div>
      </div>

      {viewMode === 'daily' ? (
        <DailyView records={byMonth[month]} />
      ) : (
        <MonthlyView monthKey={month} records={byMonth[month]} />
      )}
    </div>
  );
}
