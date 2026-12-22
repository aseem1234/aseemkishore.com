import assert from "node:assert/strict";
import test from "node:test";
import { isOpenToAll, ownersFrom } from "../src/lib/admin/access";
import { frame, progress, strokes, upTo, type Mark } from "../src/lib/admin/chart";
import { FeedError, loadFeed, parseFeed, usd } from "../src/lib/admin/feed";
import { headline } from "../src/lib/admin/words";

/** Made-up sites and round made-up amounts. */
const micros = (dollars: number) => String(BigInt(Math.round(dollars * 1_000_000)));

const site = {
  site: "north",
  name: "North",
  ads: micros(800),
  ads_state: "known",
  deals: micros(300),
  deals_known: true,
  orders: 2,
  change: micros(100),
  why: "deals +$100",
};

const month = {
  final: false,
  first_day: "2030-01-13",
  last_day: "2030-02-11",
  through: "day 42 (Feb 11)",
  revenue: micros(1100),
  ads: micros(800),
  deals: micros(300),
  orders: 2,
  complete: true,
  sites: [site],
  costs: {
    variable: micros(200),
    fixed: micros(150),
    unallocated: "0",
    contribution: micros(900),
    operating_result: null,
  },
  gaps: [{ text: "costs: fixed commitments missing", blocks: "operating_result" }],
};

const report = {
  id: "daily:portfolio:2030-02-12:v1",
  built_at: "2030-02-12T17:17:00.000Z",
  operating_start: "2030-01-01",
  held: [] as string[],
  growth: "+10.0%" as string | null,
  change: {
    revenue: micros(100),
    ads: "0",
    deals: micros(100),
    contribution: micros(80),
    operating_result: null,
  } as Record<string, string | null> | null,
  baseline: {
    first_day: "2029-12-02",
    last_day: "2029-12-31",
    revenue: micros(1000),
    ads: micros(800),
    deals: micros(200),
    complete: true,
    was: null as string | null,
  },
  target: { lower: micros(1100), upper: micros(1200), gap: "0" as string | null },
  window: month as typeof month | null,
  sources: [{ text: "deals: through Feb 11", late: false }],
};

const answer = (change: object = {}, inReport: object = {}) => ({
  schema: "growth.dashboard.v1",
  mode: "report",
  issued_at: "2030-02-12T20:00:00.000Z",
  report: { ...report, ...inReport },
  history: [
    { last_day: "2030-02-10", revenue: micros(1050), ads: micros(800), deals: micros(250), complete: true },
    { last_day: "2030-02-11", revenue: micros(1100), ads: micros(800), deals: micros(300), complete: true },
  ],
  tests: { friday: "2030-02-08", items: [] },
  fridays: [{ friday: "2030-02-08", text: "Friday review" }],
  ...change,
});

const said = (change: object = {}, inReport: object = {}) =>
  headline({ state: "ready", feed: parseFeed(answer(change, inReport)) });

test("the feed is read with exact amounts, and fields this page does not know are ignored", () => {
  const feed = parseFeed(answer({ podcasts: { channels: [] } }));
  assert.equal(feed.report?.window?.revenue, BigInt(1_100_000_000));
  assert.equal(feed.report?.window?.costs.operating_result, null);
  assert.equal("podcasts" in feed, false);
});

test("one field that does not fit makes the whole answer unusable, and the error names it", () => {
  const broken: [object, RegExp][] = [
    [answer({ schema: "growth.dashboard.v2" }), /answer\.schema/],
    [answer({ mode: "live" }), /answer\.mode/],
    [answer({ report: undefined }), /answer\.report/],
    [answer({ history: [{ last_day: "2030-02-11", revenue: 1100, ads: "0", deals: "0", complete: true }] }), /history\[0\]\.revenue/],
    [answer({ history: [{ last_day: "2030-13-11", revenue: "0", ads: "0", deals: "0", complete: true }] }), /history\[0\]\.last_day/],
    [answer({ history: [{ last_day: "2030-02-30", revenue: "0", ads: "0", deals: "0", complete: true }] }), /history\[0\]\.last_day/],
    [answer({}, { window: { ...month, revenue: "1,100" } }), /window\.revenue/],
    [answer({}, { window: { ...month, orders: -1 } }), /window\.orders/],
    [answer({}, { window: { ...month, sites: [{ ...site, ads_state: "maybe" }] } }), /sites\[0\]\.ads_state/],
  ];
  for (const [value, name] of broken) assert.throws(() => parseFeed(value), (error) => error instanceof FeedError && name.test(error.message));
  for (const value of [null, [], "off", 7]) assert.throws(() => parseFeed(value), FeedError);
});

test("amounts are printed in whole dollars, half away from zero, like the weekly report", () => {
  const cases: [string, string, string][] = [
    ["0", "$0", "+$0"],
    ["499999", "$0", "+$0"],
    ["500000", "$1", "+$1"],
    ["-499999", "$0", "+$0"],
    ["-500000", "-$1", "-$1"],
    ["1234567890123", "$1,234,568", "+$1,234,568"],
    ["-1600000000", "-$1,600", "-$1,600"],
  ];
  for (const [amount, plain, signed] of cases) {
    assert.equal(usd(BigInt(amount)), plain);
    assert.equal(usd(BigInt(amount), { signed: true }), signed);
  }
});

const settings = { GROWTH_DASHBOARD_URL: "https://revenue.test/feed", GROWTH_DASHBOARD_KEY: "a-made-up-key" };
const replies = (body: unknown, status = 200) => (async () => Response.json(body, { status })) as typeof fetch;

test("the feed is asked for with the key, without a cache and without following redirects", async () => {
  const seen: [unknown, RequestInit | undefined][] = [];
  const result = await loadFeed(settings, (async (address: unknown, init?: RequestInit) => {
    seen.push([address, init]);
    return Response.json(answer());
  }) as typeof fetch);
  assert.equal(result.state, "ready");
  assert.equal(seen.length, 1);
  assert.equal(seen[0][0], "https://revenue.test/feed");
  assert.deepEqual(seen[0][1]?.headers, { authorization: "Bearer a-made-up-key" });
  assert.equal(seen[0][1]?.cache, "no-store");
  assert.equal(seen[0][1]?.redirect, "error");
  assert.ok(seen[0][1]?.signal);
});

test("whatever goes wrong is said in words, never shown as zero, and the key is not repeated", async (t) => {
  const logged = t.mock.method(console, "error", () => {});
  const never = (async () => assert.fail("asked without settings")) as unknown as typeof fetch;
  assert.deepEqual(await loadFeed({}, never), { state: "not_connected" });
  assert.deepEqual(await loadFeed({ ...settings, GROWTH_DASHBOARD_KEY: " " }, never), { state: "not_connected" });
  for (const address of ["http://revenue.test/feed", "http://localhost.revenue.test/feed", "revenue.test"]) {
    const refused = await loadFeed({ ...settings, GROWTH_DASHBOARD_URL: address }, never);
    assert.match(headline(refused).lines.join(" "), /has to begin with https/);
  }
  const cases: [typeof fetch, RegExp][] = [
    [replies({ ok: false }, 401), /refused the key/],
    [replies({ ok: false }, 503), /error 503/],
    [replies({ ok: true }), /does not fit this page: answer\.schema/],
    [(async () => new Response("<html>")) as typeof fetch, /could not be reached/],
    [(async () => Promise.reject(new Error("a-made-up-key"))) as typeof fetch, /could not be reached/],
  ];
  for (const [ask, words] of cases) {
    const result = await loadFeed(settings, ask);
    assert.equal(result.state, "silent");
    const { title, lines } = headline(result);
    assert.equal(title, "No figures right now");
    assert.match(lines.join(" "), words);
    assert.doesNotMatch(lines.join(" "), /\$|a-made-up-key/);
  }
  assert.doesNotMatch(JSON.stringify(logged.mock.calls.map((call) => call.arguments)), /a-made-up-key/);
});

test("the headline says what happened since the start", () => {
  assert.deepEqual(said(), {
    title: "Up 10.0% since the start",
    lines: [
      "$1,100 from ads and deals in the 30 days to Feb 11, $100 more than in the 30 days before the start.",
      "The goal is reached. It begins at $1,100.",
      "Counted through day 42 (Feb 11).",
    ],
    warnings: [],
  });
  const down = said({}, {
    growth: "-34.4%",
    change: { ...report.change, revenue: micros(-344) },
    target: { ...report.target, gap: micros(444) },
    window: { ...month, final: true, through: "day 90 (Mar 31)" },
  });
  assert.equal(down.title, "Down 34.4% since the start");
  assert.match(down.lines[0], /\$344 less than/);
  assert.equal(down.lines[1], "$444 short of the goal, which begins at $1,100.");
  assert.equal(down.lines[2], "Final result, counted through day 90 (Mar 31).");
  assert.equal(said({}, { growth: "+0.0%" }).title, "Level with the start");
  assert.equal(said({}, { growth: "-0.0%" }).title, "Level with the start");
  assert.match(said({}, { baseline: { ...report.baseline, was: micros(990) } }).lines.at(-1)!, /corrected\. It was \$990 before/);
});

test("without a growth figure it says what is known and what is missing", () => {
  const held = { growth: null, change: null, target: { ...report.target, gap: null }, held: ["baseline has gaps", "latest period has gaps"] };
  assert.deepEqual(said({}, { ...held, window: { ...month, complete: false } }), {
    title: "No growth figure yet",
    lines: [
      "Known so far: $1,100 from ads and deals in the 30 days to Feb 11.",
      "The growth figure waits for this: baseline has gaps, latest period has gaps.",
    ],
    warnings: [],
  });
  assert.equal(
    said({}, { ...held, held: ["start date not set"], baseline: null, target: null }).lines[0],
    "$1,100 from ads and deals in the 30 days to Feb 11.",
  );
});

test("an empty system is described, not shown as zero", () => {
  const empty = { history: [], tests: null, fridays: [] };
  for (const [change, title] of [
    [{ ...empty, mode: "off", report: null }, "The scorecard is switched off"],
    [{ ...empty, report: null }, "No report yet"],
  ] as const) {
    const { title: words, lines } = said(change);
    assert.equal(words, title);
    assert.doesNotMatch(lines.join(" "), /\$/);
  }
  assert.equal(said({}, { window: null, growth: null, change: null, held: ["no day has every source"] }).title, "No figures yet");
});

test("an old report and a trial run are pointed out", () => {
  assert.deepEqual(said({ issued_at: "2030-02-14T17:17:00.000Z" }).warnings, []);
  assert.match(said({ issued_at: "2030-02-14T17:18:00.000Z" }).warnings[0], /from Feb 12, 12:17.PM in New York\. No newer report/);
  assert.match(said({ mode: "shadow" }).warnings[0], /trial run/);
});

const mark = (day: string, value: number, complete = true): Mark => ({ day, value, complete });

test("the chart runs from the first day to day 90, with room for the goal", () => {
  const plot = frame([mark("2030-01-01", 1000), mark("2030-02-11", 1100)], { start: "2030-01-01", levels: [1000, 1100, 1200] });
  assert.equal(plot.end, "2030-03-31");
  assert.equal(plot.x("2030-01-01"), 0);
  assert.equal(plot.x("2030-03-31"), 100);
  assert.ok(plot.y(1200) > 0 && plot.y(1000) <= 100);
  assert.ok(plot.y(1100) < plot.y(1000));
  assert.equal(plot.days.at(-1), "2030-03-31");
  assert.ok(plot.days.length <= 7);
  const late = frame([mark("2030-01-01", 1000), mark("2030-04-05", 1100)], { start: "2030-01-01" });
  assert.equal(late.x("2030-04-05"), 100);
  assert.ok(late.x(late.end!) < 100);
});

test("the amounts beside the chart are round, and it starts at zero when the values come close to it", () => {
  assert.deepEqual(frame([mark("2030-01-01", 9480), mark("2030-01-09", 20400)]).amounts, [5000, 10000, 15000, 20000, 25000]);
  assert.equal(frame([mark("2030-01-01", 1200), mark("2030-01-09", 18000)]).amounts[0], 0);
  assert.equal(frame([mark("2030-01-01", 900), mark("2030-01-09", 1000)], { fromZero: true }).amounts[0], 0);
  assert.ok(frame([mark("2030-01-01", -300), mark("2030-01-09", 1000)]).amounts[0] <= -300);
  const flat = frame([mark("2030-01-01", 0)]);
  assert.ok(flat.y(0) >= 0 && flat.y(0) <= 100);
  assert.equal(flat.x("2030-01-01"), 50);
});

test("a small change looks small", () => {
  const { amounts, y } = frame([mark("2030-01-01", 17_000), mark("2030-01-09", 17_050)]);
  assert.ok(amounts[amounts.length - 1] - amounts[0] >= 17_050 / 5);
  assert.ok(Math.abs(y(17_000) - y(17_050)) < 2);
  assert.ok(y(17_050) > 25 && y(17_050) < 75);
});

test("the chart ends with the month the page is about, also when later days exist", () => {
  const point = (last_day: string, dollars: number) => ({ last_day, revenue: micros(dollars), ads: micros(dollars), deals: "0", complete: false });
  const history = [point("2030-02-09", 1050), point("2030-02-11", 1090), point("2030-02-14", 700)];
  const read = parseFeed({ ...answer(), history });
  const shown = upTo(read.report!.window!, read.history);
  assert.deepEqual(shown.map(({ last_day }) => last_day), ["2030-02-09", "2030-02-11"]);
  assert.deepEqual([usd(shown[1].revenue), shown[1].complete], ["$1,100", true]);
  assert.equal(upTo(read.report!.window!, []).length, 1);
});

test("the YouTube figures may be absent, and a figure that could not be read is not zero", () => {
  const needs = { subscribers: 1000, hours: 4000, shorts_views: 10_000_000 };
  const channel = { name: "North videos", state: "growing", subscribers: 400, hours: 200, shorts_views: null, text: "400 of 1,000 subscribers", income: null };
  assert.equal(parseFeed(answer()).youtube, null);
  assert.equal(parseFeed(answer({ youtube: null })).youtube, null);
  const youtube = { counted_on: "2030-02-08", needs, channels: [channel, { ...channel, state: "earning", income: { last_day: "2030-02-05", amount: micros(12) } }] };
  const read = parseFeed(answer({ youtube })).youtube!;
  assert.equal(usd(read.channels[1].income!.amount), "$12");
  assert.throws(() => parseFeed(answer({ youtube: { ...youtube, channels: [{ ...channel, hours: "200" }] } })), /youtube\.channels\[0\]\.hours is not a count/);

  const reached = (change: object) => progress({ ...read.channels[0], ...change }, needs);
  assert.equal(reached({}), 0.05, "the hours are further away than the subscribers");
  assert.equal(reached({ subscribers: 10 }), 0.01);
  assert.equal(reached({ shorts_views: 5_000_000 }), 0.4, "Shorts are the other way to get there");
  assert.equal(reached({ subscribers: 5000, hours: 9000 }), 1);
  assert.equal(reached({ subscribers: null }), null);
  assert.equal(reached({ hours: null, shorts_views: null }), null);
});

test("the line breaks where figures are missing, and a single day is a dot", () => {
  const marks = [
    mark("2030-01-01", 10),
    mark("2030-01-02", 11),
    mark("2030-01-03", 4, false),
    mark("2030-01-04", 12),
    mark("2030-01-07", 12),
    mark("2030-01-11", 12),
  ];
  const drawn = strokes(marks, frame(marks));
  assert.deepEqual(drawn.map((stroke) => stroke.complete), [true, false, true, true]);
  assert.match(drawn[1].path, /^M(\S+ \S+)L\1$/);
  assert.equal(drawn[2].path.split("L").length, 2);
  assert.deepEqual(strokes([], frame([mark("2030-01-01", 1)])), []);
});

test("only the listed people are owners, and nobody is while a setting is missing", () => {
  const complete = { NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: "pk", CLERK_SECRET_KEY: "sk", ADMIN_USER_IDS: " user_a, ,user_b " };
  assert.deepEqual([...ownersFrom(complete)!], ["user_a", "user_b"]);
  for (const name of Object.keys(complete)) assert.equal(ownersFrom({ ...complete, [name]: " " }), null);
  assert.equal(ownersFrom({ ...complete, ADMIN_USER_IDS: " , " }), null);
});

test("only the sign-in page is open to everybody", () => {
  for (const path of ["/admin/sign-in", "/admin/sign-in/factor-one"]) assert.equal(isOpenToAll(path), true);
  for (const path of ["/admin", "/admin/", "/admin/sign-in-x", "/admin/other", "/admin/other/sign-in"]) assert.equal(isOpenToAll(path), false);
});
