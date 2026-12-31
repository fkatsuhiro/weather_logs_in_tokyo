import { useCallback, useState } from 'react';

/** 要素の実寸を返す。グラフの文字が拡大・縮小されないよう、SVG を実寸で描くために使う */
export function useSize(width = 320, height = 200) {
  const [size, setSize] = useState({ width, height });
  const ref = useCallback((node: HTMLElement | null) => {
    if (!node || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) setSize({ width, height });
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return [ref, size] as const;
}
