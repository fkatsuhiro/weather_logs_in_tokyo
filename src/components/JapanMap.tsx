import type { KeyboardEvent } from 'react';
import type { City, LatestWeather } from '../types/weather';
import { MAINLAND_RINGS, OKINAWA_RINGS } from '../data/japanGeometry';
import {
  LABEL_HEIGHT,
  LABEL_WIDTH,
  MAP_HEIGHT,
  MAP_WIDTH,
  OKINAWA_INSET,
  layoutCity,
  projectMainland,
  projectOkinawa,
  ringsToPath,
} from '../utils/projection';
import { getWeatherDisplay } from '../utils/weatherUtils';

interface Props {
  cities: City[];
  latest: Record<string, LatestWeather>;
  selectedId: string;
  onSelect: (id: string) => void;
}

const MAINLAND_PATH = ringsToPath(MAINLAND_RINGS, projectMainland);
const OKINAWA_PATH = ringsToPath(OKINAWA_RINGS, projectOkinawa);

const LAND = { fill: '#dbeafe', stroke: '#93c5fd', strokeWidth: 0.8, strokeLinejoin: 'round' } as const;

export function JapanMap({ cities, latest, selectedId, onSelect }: Props) {
  const items = cities.map((city) => ({
    city,
    weather: latest[city.id],
    selected: city.id === selectedId,
    ...layoutCity(city),
  }));

  const handleKeyDown = (event: KeyboardEvent, id: string) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault(); // Space would otherwise scroll the page
    onSelect(id);
  };

  return (
    // transform: none keeps the map from lifting on hover like other cards
    <div className="card" style={{ padding: 8, transform: 'none' }}>
      <style>{`
        .japan-map-city { cursor: pointer; outline: none; }
        .japan-map-city:hover rect { stroke: var(--c-primary); }
        .japan-map-city:focus-visible rect { stroke: var(--c-warm); stroke-width: 3; }
      `}</style>
      <svg
        viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
        role="group"
        aria-label="日本の主要都市の最新の天気"
        style={{ display: 'block', width: '100%', maxWidth: 600, height: 'auto', margin: '0 auto' }}
      >
        <path d={MAINLAND_PATH} {...LAND} />

        <rect {...OKINAWA_INSET} rx={10} fill="none" stroke="var(--c-border)" strokeWidth={1.5} />
        <text x={OKINAWA_INSET.x + 8} y={OKINAWA_INSET.y + 18} fontSize={11} fill="var(--c-muted)">
          沖縄
        </text>
        <path d={OKINAWA_PATH} {...LAND} />

        {/* Leader lines and dots go first so that they never cover a label */}
        <g aria-hidden="true">
          {items.map(({ city, dot, label, selected }) => (
            <g key={city.id}>
              <line x1={dot[0]} y1={dot[1]} x2={label[0]} y2={label[1]} stroke="var(--c-muted)" strokeWidth={1} />
              <circle
                cx={dot[0]}
                cy={dot[1]}
                r={selected ? 5 : 3}
                fill={selected ? 'var(--c-primary-dark)' : 'var(--c-text)'}
                stroke="#fff"
                strokeWidth={1}
              />
            </g>
          ))}
        </g>

        {items.map(({ city, weather, label: [x, y], selected }) => {
          const display = weather ? getWeatherDisplay(weather.weather_code) : null;
          const temperature = weather ? weather.temperature.toFixed(1) : null;
          return (
            <g
              key={city.id}
              className="japan-map-city"
              data-testid={`map-city-${city.id}`}
              role="button"
              tabIndex={0}
              aria-pressed={selected}
              aria-label={
                display ? `${city.name} ${display.label} ${temperature}℃` : `${city.name} データなし`
              }
              onClick={() => onSelect(city.id)}
              onKeyDown={(event) => handleKeyDown(event, city.id)}
            >
              <rect
                x={x - LABEL_WIDTH / 2}
                y={y - LABEL_HEIGHT / 2}
                width={LABEL_WIDTH}
                height={LABEL_HEIGHT}
                rx={9}
                fill={selected ? 'var(--c-primary-dark)' : 'var(--c-card)'}
                stroke={selected ? 'var(--c-primary-dark)' : 'var(--c-border)'}
                strokeWidth={1.5}
              />
              <g fill={selected ? '#fff' : 'var(--c-text)'} textAnchor="middle" style={{ userSelect: 'none' }}>
                <text x={x} y={y - 3} fontSize={13} fontWeight={700}>
                  {city.name}
                </text>
                <text x={x} y={y + 13} fontSize={13}>
                  {display ? `${display.icon} ${temperature}°` : '—'}
                </text>
              </g>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
