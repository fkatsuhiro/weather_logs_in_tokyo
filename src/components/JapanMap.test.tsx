import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import cities from '../data/cities.json';
import {
  LABEL_HEIGHT,
  LABEL_WIDTH,
  MAP_HEIGHT,
  MAP_WIDTH,
  OKINAWA_INSET,
  layoutCity,
} from '../utils/projection';
import { JapanMap } from './JapanMap';

const latest = { tokyo: { time: '2026-12-31T09:00', weather_code: 0, temperature: 8 } };

function setup(selectedId = 'tokyo') {
  const onSelect = vi.fn();
  render(<JapanMap cities={cities} latest={latest} selectedId={selectedId} onSelect={onSelect} />);
  return { onSelect, user: userEvent.setup() };
}

describe('JapanMap', () => {
  it('shows every city, with weather or a no-data placeholder', () => {
    setup();
    for (const city of cities) {
      expect(screen.getByTestId(`map-city-${city.id}`)).toHaveTextContent(city.name);
    }
    expect(screen.getByRole('button', { name: '東京 快晴 8.0℃' })).toHaveTextContent('☀️ 8.0°');
    expect(screen.getByRole('button', { name: '札幌 データなし' })).toHaveTextContent('—');
  });

  it('marks only the selected city as pressed', () => {
    setup('osaka');
    const pressed = screen.getAllByRole('button', { pressed: true });
    expect(pressed).toEqual([screen.getByTestId('map-city-osaka')]);
  });

  it('selects a city by click, Enter and Space', async () => {
    const { onSelect, user } = setup();
    await user.click(screen.getByTestId('map-city-naha'));
    screen.getByTestId('map-city-sendai').focus();
    await user.keyboard('{Enter}');
    await user.keyboard(' ');
    expect(onSelect.mock.calls).toEqual([['naha'], ['sendai'], ['sendai']]);
  });

  it('is reachable with Tab', async () => {
    const { user } = setup();
    await user.tab();
    expect(screen.getByTestId(`map-city-${cities[0].id}`)).toHaveFocus();
  });
});

describe('map label layout', () => {
  const items = cities.map((city) => {
    const { dot, label } = layoutCity(city);
    return {
      id: city.id,
      dot,
      label,
      left: label[0] - LABEL_WIDTH / 2,
      right: label[0] + LABEL_WIDTH / 2,
      top: label[1] - LABEL_HEIGHT / 2,
      bottom: label[1] + LABEL_HEIGHT / 2,
    };
  });
  type Item = (typeof items)[number];
  const contains = (box: Item, [x, y]: number[]) =>
    x > box.left && x < box.right && y > box.top && y < box.bottom;

  it('keeps labels inside the map and apart from each other', () => {
    for (const a of items) {
      expect(a.left >= 0 && a.top >= 0 && a.right <= MAP_WIDTH && a.bottom <= MAP_HEIGHT, a.id).toBe(true);
      for (const b of items) {
        if (a === b) continue;
        const overlaps = a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        expect(overlaps, `${a.id} / ${b.id}`).toBe(false);
      }
    }
  });

  it('keeps labels from hiding other cities or leader lines', () => {
    for (const box of items) {
      for (const other of items) {
        if (box === other) continue;
        for (let t = 0; t <= 1; t += 0.01) {
          const point = [0, 1].map((i) => other.dot[i] + (other.label[i] - other.dot[i]) * t);
          expect(contains(box, point), `${box.id} covers ${other.id}`).toBe(false);
        }
      }
    }
  });

  it('places Naha inside the Okinawa inset', () => {
    const { x, y, width, height } = OKINAWA_INSET;
    const naha = items.find((item) => item.id === 'naha')!;
    expect(naha.left >= x && naha.right <= x + width && naha.top >= y && naha.bottom <= y + height).toBe(true);
    expect(naha.dot[0]).toBeGreaterThan(x);
    expect(naha.dot[1]).toBeLessThan(y + height);
  });
});
