/**
 * What the revenue system answers. The private page shows nothing else, so an answer that
 * does not fit is refused as a whole: no figure is better than a wrong one. Fields this page
 * does not know are ignored, so the other side can add some.
 */

type Check<T> = (value: unknown, at: string) => T;
type Checked<C> = C extends Check<infer T> ? T : never;

export class FeedError extends Error {}

function refuse(at: string, expected: string): never {
  throw new FeedError(`${at} is not ${expected}`);
}

const text: Check<string> = (value, at) => (typeof value === "string" ? value : refuse(at, "text"));
const flag: Check<boolean> = (value, at) => (typeof value === "boolean" ? value : refuse(at, "yes or no"));
const count: Check<number> = (value, at) =>
  Number.isSafeInteger(value) && (value as number) >= 0 ? (value as number) : refuse(at, "a count");

/** Millionths of a dollar, as text. */
const money: Check<bigint> = (value, at) =>
  typeof value === "string" && /^(?:0|-?[1-9]\d{0,17})$/.test(value) ? BigInt(value) : refuse(at, "an amount");

const moment: Check<string> = (value, at) =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/.test(value) && !Number.isNaN(Date.parse(value))
    ? value
    : refuse(at, "a point in time");

/** `Date.parse` takes February 30 for March 2, so the way back has to give the same day. */
const isDay = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().startsWith(value);

const day: Check<string> = (value, at) => (typeof value === "string" && isDay(value) ? value : refuse(at, "a day"));

const oneOf =
  <T extends string>(...allowed: T[]): Check<T> =>
  (value, at) =>
    allowed.find((item) => item === value) ?? refuse(at, allowed.join(" or "));

const maybe =
  <T>(check: Check<T>): Check<T | null> =>
  (value, at) =>
    value === null ? null : check(value, at);

/** A field that the other side got later than this page. An answer without it is fine. */
const later =
  <T>(check: Check<T>): Check<T | null> =>
  (value, at) =>
    value == null ? null : check(value, at);

const list =
  <T>(check: Check<T>): Check<T[]> =>
  (value, at) =>
    Array.isArray(value) ? value.map((item, index) => check(item, `${at}[${index}]`)) : refuse(at, "a list");

const record =
  <S extends Record<string, Check<unknown>>>(shape: S): Check<{ [K in keyof S]: Checked<S[K]> }> =>
  (value, at) => {
    if (typeof value !== "object" || value === null) return refuse(at, "a record");
    const fields = value as Record<string, unknown>;
    return Object.fromEntries(
      Object.entries(shape).map(([key, check]) => [key, check(fields[key], `${at}.${key}`)]),
    ) as { [K in keyof S]: Checked<S[K]> };
  };

const site = record({
  site: text,
  name: text,
  ads: money,
  /** `incomplete`: the amount is only what is known. `none`: the site shows no ads. */
  ads_state: oneOf("known", "incomplete", "none"),
  deals: money,
  deals_known: flag,
  orders: count,
  /** Since the 30 days before the start. Null while the two cannot be compared. */
  change: maybe(money),
  why: maybe(text),
});

const month = record({
  /** True for the last 30 of the 90 days. Before that it is the latest 30 days. */
  final: flag,
  first_day: day,
  last_day: day,
  through: text,
  revenue: money,
  ads: money,
  deals: money,
  orders: count,
  complete: flag,
  sites: list(site),
  costs: record({
    variable: money,
    fixed: money,
    unallocated: money,
    contribution: maybe(money),
    operating_result: maybe(money),
  }),
  gaps: list(record({ text, blocks: oneOf("growth", "contribution", "operating_result") })),
});

const report = record({
  built_at: moment,
  operating_start: maybe(day),
  /** Why there is no growth figure. Empty when there is one. */
  held: list(text),
  growth: maybe(text),
  change: maybe(
    record({
      revenue: money,
      ads: money,
      deals: money,
      contribution: maybe(money),
      operating_result: maybe(money),
    }),
  ),
  /** The 30 days before the start. `was` is its revenue before a correction. */
  baseline: maybe(
    record({
      first_day: day,
      last_day: day,
      revenue: money,
      ads: money,
      deals: money,
      complete: flag,
      was: maybe(money),
    }),
  ),
  /** `gap` is what is left up to the lower end. Null while the month has gaps. */
  target: maybe(record({ lower: money, upper: money, gap: maybe(money) })),
  /** Null before the first source has sent a day. */
  window: maybe(month),
  sources: list(record({ text, late: flag })),
});

const channel = record({
  name: text,
  /** `ready`: it may apply for ads and has not. `unknown`: its figures could not be read. */
  state: oneOf("earning", "ready", "growing", "unknown"),
  subscribers: maybe(count),
  /** Hours of its long videos watched in 365 days. */
  hours: maybe(count),
  /** Views of its Shorts in 90 days. */
  shorts_views: maybe(count),
  text,
  /** Its ad income of 30 days. Null without permission to read it. */
  income: maybe(record({ last_day: day, amount: money })),
});

const youtube = record({
  counted_on: day,
  /** What YouTube asks for: the subscribers, and one of the other two. */
  needs: record({ subscribers: count, hours: count, shorts_views: count }),
  channels: list(channel),
});

const feed = record({
  schema: oneOf("growth.dashboard.v1"),
  mode: oneOf("off", "shadow", "report", "pilot"),
  issued_at: moment,
  report: maybe(report),
  /** The revenue of the 30 days up to each day, oldest first. A day without figures is absent. */
  history: list(record({ last_day: day, revenue: money, ads: money, deals: money, complete: flag })),
  tests: maybe(
    record({
      friday: day,
      items: list(record({ alias: text, name: text, text, question: maybe(text), command: maybe(text) })),
    }),
  ),
  fridays: list(record({ friday: day, text })),
  youtube: later(youtube),
});

export type Feed = Checked<typeof feed>;
export type Report = Checked<typeof report>;
export type Month = Checked<typeof month>;
export type Site = Checked<typeof site>;
export type Point = Feed["history"][number];
export type Youtube = Checked<typeof youtube>;

export const parseFeed = (value: unknown): Feed => feed(value, "answer");

const DOLLAR = BigInt(1_000_000);
const ZERO = BigInt(0);
const absolute = (amount: bigint) => (amount < ZERO ? -amount : amount);

/** Whole dollars, rounded like the Telegram report and the mail round them. */
export function usd(amount: bigint, { signed = false } = {}): string {
  const dollars = (absolute(amount) + DOLLAR / BigInt(2)) / DOLLAR;
  const sign = amount < ZERO && dollars > ZERO ? "-" : signed ? "+" : "";
  return `${sign}$${dollars.toLocaleString("en-US")}`;
}

/** For drawing only. Printed amounts come from `usd`. */
export const dollars = (amount: bigint): number => Number(amount) / 1_000_000;

export interface Settings {
  [name: string]: string | undefined;
}

export type Answer =
  | { state: "ready"; feed: Feed }
  | { state: "not_connected" }
  | { state: "silent"; why: string };

/** Asks the revenue system. It never throws: the page says what is wrong instead. */
export async function loadFeed(settings: Settings, ask: typeof fetch = fetch): Promise<Answer> {
  const address = settings.GROWTH_DASHBOARD_URL?.trim();
  const key = settings.GROWTH_DASHBOARD_KEY?.trim();
  if (!address || !key) return { state: "not_connected" };
  // The key and the figures only travel encrypted, except to a test server on the same computer.
  if (!/^https:\/\/|^http:\/\/localhost[:/]/.test(address)) return silent("GROWTH_DASHBOARD_URL has to begin with https://.");
  try {
    const response = await ask(address, {
      headers: { authorization: `Bearer ${key}` },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status === 401) return silent("It refused the key. GROWTH_DASHBOARD_KEY has to be the same on both sides.");
    if (!response.ok) return silent(`It answered with error ${response.status}. Try again in a few minutes.`);
    return { state: "ready", feed: parseFeed(await response.json()) };
  } catch (error) {
    if (error instanceof FeedError) return silent(`Its answer does not fit this page: ${error.message}.`);
    return silent("It could not be reached. Try again in a few minutes.");
  }
}

function silent(why: string): Answer {
  console.error("admin: no figures from the revenue system.", why);
  return { state: "silent", why };
}
