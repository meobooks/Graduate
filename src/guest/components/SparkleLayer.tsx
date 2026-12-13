import type { CSSProperties } from 'react';

const range = (count: number) => Array.from({ length: count }, (_, index) => index);
const style = (vars: Record<string, string>) => vars as CSSProperties;
const percent = (index: number, seed: number) => `${((index * seed) % 94) + 3}%`;

/** Petals, snow and twinkling stars. Fixed to the screen, so the count stays small. */
export function SparkleLayer() {
  return (
    <div aria-hidden="true" className="fx-layer">
      {range(10).map((i) => (
        <span
          key={`petal-${i}`}
          className="fx-petal"
          style={style({
            '--x': percent(i, 37),
            '--dur': `${9 + (i % 4) * 2}s`,
            '--delay': `${-i * 1.7}s`,
          })}
        />
      ))}
      {range(14).map((i) => (
        <span
          key={`snow-${i}`}
          className="fx-snow"
          style={style({
            '--x': percent(i, 53),
            '--size': `${3 + (i % 3) * 2}px`,
            '--dur': `${8 + (i % 5) * 2}s`,
            '--delay': `${-i * 1.3}s`,
          })}
        />
      ))}
      {range(12).map((i) => (
        <span
          key={`star-${i}`}
          className="fx-star"
          style={style({
            '--x': percent(i, 41),
            '--y': `${((i * 67) % 88) + 4}%`,
            '--size': `${10 + (i % 3) * 6}px`,
            '--c': i % 2 === 0 ? '#e0952f' : '#ffffff',
            '--dur': `${1.6 + (i % 4) * 0.5}s`,
            '--delay': `${-i * 0.7}s`,
          })}
        />
      ))}
    </div>
  );
}
