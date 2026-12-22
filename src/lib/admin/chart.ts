import type { Month, Point, Youtube } from "./feed";

/**
 * Where things go on the revenue chart. Every position is a percentage of the drawing area,
 * so the page can draw it on the server at any size, with real text on top of the lines.
 */

const DAY_MS = 86_400_000;
/** Days without a report are bridged up to here. After that the line breaks. */
const LONGEST_BRIDGE = 3;
/** The goal is about the last 30 of the 90 days after the start. */
const LAST_DAY = 90;

const numberOf = (day: string) => Math.round(Date.parse(day) / DAY_MS);
const dayOf = (number: number) => new Date(number * DAY_MS).toISOString().slice(0, 10);
const round = (value: number) => Math.round(value * 100) / 100;

export interface Mark {
  day: string;
  value: number;
  /** False when the value is only what is known. */
  complete: boolean;
}

/** The days up to the month that the page is about. It is the last one, with the same amounts. */
export const upTo = ({ last_day, revenue, ads, deals, complete }: Month, history: Point[]): Point[] => [
  ...history.filter((point) => point.last_day < last_day),
  { last_day, revenue, ads, deals, complete },
];

export interface Frame {
  x: (day: string) => number;
  y: (value: number) => number;
  /** The width of one day. */
  step: number;
  amounts: number[];
  days: string[];
  /** The last day of the 90, or null without a start. */
  end: string | null;
}

/** `levels` are amounts besides the line that must be visible, like the goal. */
export function frame(
  marks: Mark[],
  { start = null, levels = [], fromZero = false }: { start?: string | null; levels?: number[]; fromZero?: boolean } = {},
): Frame {
  const days = [...marks.map((mark) => numberOf(mark.day)), ...(start ? [numberOf(start), numberOf(start) + LAST_DAY - 1] : [])];
  let [first, last] = [Math.min(...days), Math.max(...days)];
  if (first === last) [first, last] = [first - 1, last + 1];
  const values = [...marks.map((mark) => mark.value), ...levels];
  const amounts = steps(Math.min(...values), Math.max(...values), fromZero);
  const [low, high] = [amounts[0], amounts[amounts.length - 1]];
  return {
    x: (day) => round(((numberOf(day) - first) / (last - first)) * 100),
    y: (value) => round(((high - value) / (high - low)) * 100),
    step: round(100 / (last - first)),
    amounts,
    days: datesBetween(first, last),
    end: start ? dayOf(numberOf(start) + LAST_DAY - 1) : null,
  };
}

/** Round amounts from below the lowest value to above the highest one. */
function steps(lowest: number, highest: number, fromZero: boolean): number[] {
  // Close to zero, zero itself is the more honest lower end.
  const atZero = fromZero || (lowest >= 0 && lowest <= highest * 0.3);
  // A small change has to look small, so the chart shows at least a fifth of the amount.
  const room = atZero ? 0 : Math.max(0, highest * 0.2 - (highest - lowest)) / 2;
  const from = atZero ? Math.min(0, lowest) : lowest - room;
  const rough = Math.max(highest + room - from, 100) / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const size = power * ([1, 2, 2.5, 5].find((factor) => factor * power >= rough) ?? 10);
  const [bottom, top] = [Math.floor(from / size), Math.ceil((highest + Math.max(room, size * 0.15)) / size)];
  return Array.from({ length: top - bottom + 1 }, (_, index) => (bottom + index) * size);
}

/** At most seven days, counted back from the last one. */
function datesBetween(first: number, last: number): string[] {
  const size = [1, 2, 7, 14, 28, 56].find((length) => (last - first) / length <= 6) ?? 112;
  const found: string[] = [];
  for (let number = last; number >= first; number -= size) found.unshift(dayOf(number));
  return found;
}

export interface Stroke {
  complete: boolean;
  /** An SVG path in percent. */
  path: string;
  from: number;
  to: number;
}

/** One stroke for each run of days that are all complete, or all incomplete. */
export function strokes(marks: Mark[], { x, y }: Pick<Frame, "x" | "y">): Stroke[] {
  const runs: Mark[][] = [];
  for (const mark of marks) {
    const run = runs.at(-1);
    const before = run?.at(-1);
    if (run && before?.complete === mark.complete && numberOf(mark.day) - numberOf(before.day) <= LONGEST_BRIDGE) {
      run.push(mark);
    } else {
      runs.push([mark]);
    }
  }
  return runs.map((run) => {
    const points = run.map((mark) => `${x(mark.day)} ${y(mark.value)}`);
    return {
      complete: run[0].complete,
      // With round ends, a line back to its own start is drawn as a dot.
      path: `M${points[0]}L${(points.length > 1 ? points.slice(1) : points).join("L")}`,
      from: x(run[0].day),
      to: x(run[run.length - 1].day),
    };
  });
}

/** How much of what YouTube asks for a channel has, by the requirement that is furthest away. */
export function progress(
  { subscribers, hours, shorts_views }: Pick<Youtube["channels"][number], "subscribers" | "hours" | "shorts_views">,
  needs: Youtube["needs"],
): number | null {
  if (subscribers === null || (hours === null && shorts_views === null)) return null;
  const watched = Math.max((hours ?? 0) / needs.hours, (shorts_views ?? 0) / needs.shorts_views);
  return Math.min(1, subscribers / needs.subscribers, watched);
}
