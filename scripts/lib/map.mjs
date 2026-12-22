// assets/map.svg covers longitude 60 to 160 and latitude 38 to -46, at 10 units per degree.
import { esc } from '../../assets/js/shared.js';

const xy = (c) => [Math.round((c.lon - 60) * 10), Math.round((38 - c.lat) * 10)];
const LABEL_LEFT = new Set(['SYD', 'BNE', 'ADL', 'DEL', 'BOM', 'CMB', 'COK', 'AMD', 'ATQ']);

export function arc(a, b) {
  const [x1, y1] = xy(a), [x2, y2] = xy(b);
  const cx = (x1 + x2) / 2 + (y2 - y1) * 0.2, cy = (y1 + y2) / 2 - (x2 - x1) * 0.2;
  return `M${x1} ${y1}Q${Math.round(cx)} ${Math.round(cy)} ${x2} ${y2}`;
}
export function dot(c, label) {
  const [x, y] = xy(c);
  const left = LABEL_LEFT.has(c.code);
  return `<g data-city="${c.code}"><circle cx="${x}" cy="${y}" r="6"/>${label ? `<text x="${x + (left ? -14 : 14)}" y="${y + (c.code === 'MEL' ? 24 : 8)}"${left ? ' text-anchor="end"' : ''}>${esc(c.city)}</text>` : ''}</g>`;
}
export const map = (label, inner) => `<svg class="map" viewBox="0 0 1000 840" role="img" aria-label="${esc(label)}"><image href="/map.svg" width="1000" height="840"/>${inner}</svg>`;
