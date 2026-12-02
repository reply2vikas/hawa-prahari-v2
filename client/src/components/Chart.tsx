import { hourLabel } from '../labels.js';

export interface Series {
  name: string;
  values: readonly number[];
  className: string;
}

interface Props {
  title: string;
  unit: string;
  series: readonly Series[];
  highlightHour?: number | null;
}

const W = 640;
const H = 220;
const PAD = { left: 44, right: 12, top: 12, bottom: 28 };

/** Accessible hourly line chart: an SVG for sighted users plus a data table in a disclosure. */
export function Chart({ title, unit, series, highlightHour = null }: Props) {
  const max = Math.max(1, ...series.flatMap((s) => s.values));
  const x = (h: number): number => PAD.left + (h / 23) * (W - PAD.left - PAD.right);
  const y = (v: number): number => H - PAD.bottom - (v / max) * (H - PAD.top - PAD.bottom);
  const ticks = [0, 6, 12, 18, 23];
  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${title}. Data table follows.`}>
        <line
          x1={PAD.left}
          x2={W - PAD.right}
          y1={H - PAD.bottom}
          y2={H - PAD.bottom}
          className="axis"
        />
        <text x={4} y={PAD.top + 10} className="tick">{`${Math.round(max)} ${unit}`}</text>
        {ticks.map((h) => (
          <text key={h} x={x(h)} y={H - 8} className="tick" textAnchor="middle">
            {hourLabel(h)}
          </text>
        ))}
        {highlightHour !== null && (
          <rect
            x={x(highlightHour) - 6}
            y={PAD.top}
            width={12}
            height={H - PAD.top - PAD.bottom}
            className="highlight"
          />
        )}
        {series.map((s) => (
          <polyline
            key={s.name}
            className={`line ${s.className}`}
            points={s.values.map((v, h) => `${x(h)},${y(v)}`).join(' ')}
          />
        ))}
      </svg>
      <figcaption>
        <ul className="legend">
          {series.map((s) => (
            <li key={s.name}>
              <span className={`swatch ${s.className}`} aria-hidden="true" /> {s.name}
            </li>
          ))}
        </ul>
        <details>
          <summary>Show the numbers</summary>
          <table>
            <caption>{title}</caption>
            <thead>
              <tr>
                <th scope="col">Hour</th>
                {series.map((s) => (
                  <th scope="col" key={s.name}>{`${s.name} (${unit})`}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(series[0]?.values ?? []).map((_, h) => (
                <tr key={h}>
                  <th scope="row">{hourLabel(h)}</th>
                  {series.map((s) => (
                    <td key={s.name}>{Math.round(s.values[h] ?? 0)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </figcaption>
    </figure>
  );
}
