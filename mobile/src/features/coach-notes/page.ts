import { monthDay } from '../../lib/dates.ts';
import type { CoachNotes, CoachNotesView } from '../../lib/types.ts';

// The page someone hands to a coach or doctor. The preview and the PDF are both made from
// `pageOf`, so what they check on screen is exactly what they share.

export type Section = { title: string; lines: string[]; note?: string };
export type Page = { title: string; about: string[]; sections: Section[]; footer: string };

/** More than this and the page stops fitting on one sheet. */
const MAX_FLARES = 4;
const dayCount = (days: number) => `${days} ${days === 1 ? 'day' : 'days'}`;
const year = (day: string) => day.slice(0, 4);
const fullDay = (day: string) => `${monthDay(day)}, ${year(day)}`;

function flareLine({ start, end, days, ongoing, marked, fields }: CoachNotesView['flares'][number]) {
  const from = year(start) === year(end) ? monthDay(start) : fullDay(start);
  const when = ongoing ? `Since ${fullDay(start)}, still going at my last check-in` : start === end ? fullDay(start) : `${from} to ${fullDay(end)}`;
  const rose = fields.length ? ` Changed most: ${fields.slice(0, 3).join(', ')}.` : '';
  return `${when} (${dayCount(days)}, ${marked ? 'marked by me' : 'found from my daily scores'}).${rose}`;
}

const paragraphs = (text: string) => text.split(/\s*\n\s*/).map((line) => line.trim()).filter(Boolean);

/** Everything on the page. Only what the person wrote or added is on it. */
export function pageOf(notes: CoachNotes, view: Omit<CoachNotesView, 'notes'>, name: string, today: string): Page {
  const has = (item: CoachNotes['include'][number]) => notes.include.includes(item);
  const written: [string, string][] = [
    ['How it affects me', notes.affects],
    ['What I limit or avoid', notes.limits],
    ['What helps', notes.helps],
  ];
  const sections: Section[] = written
    .map(([title, text]) => ({ title, lines: paragraphs(text) }))
    .filter(({ lines }) => lines.length > 0);
  if (has('conditions') && view.conditions.length)
    sections.unshift({ title: 'My conditions', lines: [view.conditions.join(', ')] });
  if (has('flares') && view.flares.length) {
    const { flares, asOf } = view;
    const shown = flares.slice(0, MAX_FLARES);
    sections.push({
      title: 'Flares in the last 6 months',
      lines: shown.map(flareLine),
      note: [
        flares.length > shown.length ? `The newest ${shown.length} of ${flares.length}.` : '',
        `From my own check-ins${asOf ? `, up to ${fullDay(asOf)}` : ''}. A flare is one I marked, or a run of days clearly worse than my usual. Flares on days I didn't check in are missing.`,
      ]
        .filter(Boolean)
        .join(' '),
    });
  }
  return {
    title: 'About my health and training',
    about: [has('name') ? name.trim() : '', fullDay(today)].filter(Boolean),
    sections,
    footer: 'Written by me in Baseline+. Not a medical record or a diagnosis.',
  };
}

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escape = (text: string) => text.replace(/[&<>"']/g, (character) => ENTITIES[character]);

/** The page as HTML, for the phone to turn into a PDF. It loads nothing from anywhere. */
export function pageHtml({ title, about, sections, footer }: Page): string {
  const body = sections
    .map(
      (section) =>
        `<section><h2>${escape(section.title)}</h2>${section.lines.map((line) => `<p>${escape(line)}</p>`).join('')}${
          section.note ? `<p class="note">${escape(section.note)}</p>` : ''
        }</section>`
    )
    .join('');
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${escape(title)}</title><style>
body{margin:0;font:11pt/1.4 -apple-system,system-ui,sans-serif;color:#1c211e;overflow-wrap:anywhere}
h1{margin:0;font:400 23pt/1.15 Georgia,serif}
header{padding-bottom:9pt;border-bottom:1pt solid #cbcdc9}
header p{margin:4pt 0 0;color:#5c605d}
section{margin-top:13pt;break-inside:avoid}
h2{margin:0 0 3pt;font-size:11.5pt}
section p{margin:0 0 3pt}
.note,footer{font-size:9pt;color:#5c605d}
footer{margin-top:16pt}
</style></head><body><header><h1>${escape(title)}</h1><p>${escape(about.join(' · '))}</p></header>${body}<footer>${escape(footer)}</footer></body></html>`;
}
