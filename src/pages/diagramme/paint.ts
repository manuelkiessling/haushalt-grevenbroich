/**
 * One convention for "what kind of number" on every chart: the surer the number, the more solid the mark.
 *   Ist            solid
 *   Ist, vorläufig solid, lighter
 *   beschlossen    hatched with an outline
 *   Entwurf        light tint with an outline
 *   Planung        empty, dashed outline
 * The legend (StatusKey) says so in words; colour stays the job's colour (Erträge, Aufwendungen, Fehlbetrag).
 */
import type { Status } from '../../data/site.ts';
import { COLOR, type Hue } from './data.ts';

export const STATUS_ORDER: Status[] = ['ist', 'ist-vorlaeufig', 'beschlossen', 'entwurf', 'planung'];

export function paint(s: Status, hue: Hue, sw = 2): Record<string, string | number> {
  const c = COLOR[hue];
  switch (s) {
    case 'ist':
      return { fill: c, stroke: 'none' };
    case 'ist-vorlaeufig':
      return { fill: c, 'fill-opacity': 0.55, stroke: 'none' };
    case 'beschlossen':
      return { fill: `url(#dz-hatch-${hue})`, stroke: c, 'stroke-width': sw };
    case 'entwurf':
      return { fill: c, 'fill-opacity': 0.24, stroke: c, 'stroke-width': sw };
    case 'planung':
      return { fill: '#ffffff', stroke: c, 'stroke-width': sw, 'stroke-dasharray': '5 3' };
  }
}

/** a short word for small labels */
export const STATUS_SHORT: Record<Status, string> = {
  ist: 'Ist',
  'ist-vorlaeufig': 'vorläufig',
  beschlossen: 'beschlossen',
  entwurf: 'Entwurf',
  planung: 'Planung',
};
