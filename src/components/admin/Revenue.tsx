import Channels from "@/components/admin/Channels";
import Heading from "@/components/admin/Heading";
import RevenueChart from "@/components/admin/RevenueChart";
import SiteList from "@/components/admin/SiteList";
import { frame, strokes, upTo, type Mark } from "@/lib/admin/chart";
import { dollars, usd, type Answer, type Feed, type Month, type Point, type Report } from "@/lib/admin/feed";
import { headline, HOLDS_BACK, shortDay, shortTime } from "@/lib/admin/words";

/** Named once, so that ads and deals look the same in every chart. */
const COLOURS = {
  "--ads": "#338ced",
  "--deals": "#e76624",
  "--good": "#0aac23",
  "--late": "#fbb315",
} as React.CSSProperties;

export default function Revenue({ answer, action }: { answer: Answer; action: React.ReactNode }) {
  const { title, lines, warnings } = headline(answer);
  const feed = answer.state === "ready" ? answer.feed : null;
  const report = feed?.report ?? null;
  const month = report?.window ?? null;
  const history = feed && month ? upTo(month, feed.history) : [];
  const waiting = feed?.tests?.items.filter((test) => test.question) ?? [];
  const ready = feed?.youtube?.channels.filter((channel) => channel.state === "ready") ?? [];

  return (
    <div className="mx-auto max-w-6xl px-6 pb-24 pt-12 sm:pt-16" style={COLOURS}>
      <div className="flex flex-col justify-between gap-x-10 gap-y-4 sm:flex-row">
        <div>
          <h1 className="max-w-3xl text-4xl font-semibold leading-[1.05] tracking-tight text-zinc-50 sm:text-6xl">{title}</h1>
          <div className="mt-6 max-w-2xl space-y-1 text-lg leading-relaxed text-zinc-300">
            {lines.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
        </div>
        <div>{action}</div>
      </div>
      {warnings.map((warning) => (
        <p key={warning} className="mt-4 flex max-w-2xl gap-2.5 text-zinc-200">
          <Late />
          {warning}
        </p>
      ))}

      {waiting.length + ready.length > 0 ? (
        <section aria-labelledby="waiting" className="mt-10 max-w-3xl rounded-lg border border-[var(--late)]/60 px-6 py-5">
          <h2 id="waiting" className="text-xl font-semibold text-zinc-50">
            Waiting for you
          </h2>
          {waiting.map((test) => (
            <div key={test.alias} className="mt-3 leading-relaxed text-zinc-300">
              <p>
                {test.name} ({test.alias}): {test.question}
              </p>
              {test.command ? (
                <p className="mt-1">
                  The answer goes to Telegram: <code className="rounded bg-zinc-800 px-2 py-0.5 text-zinc-50">{test.command}</code>
                </p>
              ) : null}
            </div>
          ))}
          {ready.map((channel) => (
            <p key={channel.name} className="mt-3 leading-relaxed text-zinc-300">
              {channel.name} on YouTube: {channel.text}
            </p>
          ))}
        </section>
      ) : null}

      {report && month ? (
        <>
          <div className="mt-16">
            {history.length > 1 ? (
              <RevenueChart history={history} report={report} />
            ) : (
              <p className="text-zinc-400">The chart begins with the second day of figures.</p>
            )}
          </div>
          <div className="mt-16 grid gap-x-16 gap-y-12 md:grid-cols-2">
            <Part name="Ads" of="ads" history={history} report={report} month={month} />
            <Part name="Deals" of="deals" history={history} report={report} month={month} />
          </div>
        </>
      ) : null}

      {month ? <SiteList sites={month.sites} /> : null}

      {report ? (
        <div className="mt-20 grid gap-x-16 gap-y-16 md:grid-cols-2">
          {month ? <Costs month={month} change={report.change} /> : null}
          <Sources report={report} />
        </div>
      ) : null}

      {feed?.youtube ? <Channels youtube={feed.youtube} /> : null}
      {feed?.tests ? <Tests tests={feed.tests} /> : null}
      {feed && feed.fridays.length > 0 ? <Fridays fridays={feed.fridays} /> : null}

      {report ? (
        <p className="mt-20 text-sm text-zinc-400">
          Report built {shortTime(report.built_at)}. The same stored figures feed Telegram and the weekly mail.
        </p>
      ) : null}
    </div>
  );
}

const Late = () => (
  <svg className="mt-1 h-4 w-4 shrink-0 text-[var(--late)]" viewBox="0 0 16 16" fill="currentColor" role="img" aria-label="Attention">
    <path d="M8 1.2a1 1 0 0 1 .87.5l6.2 11a1 1 0 0 1-.87 1.5H1.8a1 1 0 0 1-.87-1.5l6.2-11A1 1 0 0 1 8 1.2Zm0 4.1a.8.8 0 0 0-.8.85l.2 3.2a.6.6 0 0 0 1.2 0l.2-3.2A.8.8 0 0 0 8 5.3Zm0 5.4a.9.9 0 1 0 0 1.8.9.9 0 0 0 0-1.8Z" />
  </svg>
);

const Fine = () => (
  <svg className="mt-1 h-4 w-4 shrink-0 text-[#53c556]" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="Up to date">
    <path d="m3.2 8.6 3.1 3.1 6.5-7.2" />
  </svg>
);

/** Ads or deals on their own, from zero, in the colour they have everywhere on this page. */
function Part({ name, of, history, report, month }: { name: string; of: "ads" | "deals"; history: Point[]; report: Report; month: Month }) {
  const marks: Mark[] = history.map((point) => ({ day: point.last_day, value: dollars(point[of]), complete: point.complete }));
  const baseline = report.baseline?.complete ? report.baseline[of] : null;
  const plot = frame(marks, { start: report.operating_start, levels: baseline === null ? [] : [dollars(baseline)], fromZero: true });
  const floor = plot.y(0);
  const change = report.change?.[of] ?? null;
  const known = month.sites.every((site) => (of === "ads" ? site.ads_state !== "incomplete" : site.deals_known));
  const last = marks[marks.length - 1];
  const colour = `var(--${of})`;
  return (
    <section aria-label={name}>
      <h2 className="flex items-center gap-2.5 text-lg text-zinc-300">
        <span className="h-3 w-3 rounded-sm" style={{ background: colour }} aria-hidden="true" />
        {name}
      </h2>
      <p className="mt-1 text-3xl font-semibold text-zinc-50">{usd(month[of])}</p>
      <p className="mt-1 text-zinc-400">
        {known ? "" : "Known so far. "}
        {change === null ? "" : `${usd(change, { signed: true })} since the start. `}
        {of === "deals" ? `${month.orders} ${month.orders === 1 ? "order" : "orders"} delivered.` : ""}
      </p>
      {marks.length > 1 ? (
        <div className="relative mt-5 h-24 border-b border-zinc-700" aria-hidden="true">
          <svg className="absolute inset-0 h-full w-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none" fill="none">
            {baseline === null ? null : (
              <path d={`M0 ${plot.y(dollars(baseline))}H100`} stroke="#9c9c9c" strokeWidth="1" strokeDasharray="5 6" vectorEffect="non-scaling-stroke" />
            )}
            {strokes(marks, plot).map((line) => (
              <g key={line.path} opacity={line.complete ? 1 : 0.55}>
                <path d={`${line.path}V${floor}H${line.from}Z`} fill={colour} fillOpacity="0.12" />
                <path d={line.path} stroke={colour} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
              </g>
            ))}
          </svg>
          <span
            className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-[var(--background)]"
            style={{ background: colour, left: `${plot.x(last.day)}%`, top: `${plot.y(last.value)}%` }}
          />
        </div>
      ) : null}
    </section>
  );
}

/** From revenue down to what is left. */
function Costs({ month, change }: { month: Month; change: Report["change"] }) {
  const { variable, fixed, unallocated, contribution, operating_result } = month.costs;
  const cost = (amount: bigint) => usd(-amount);
  // The daily costs hold back the contribution. The fixed ones also come from the owner's own list.
  const missing = (...parts: string[]) => month.gaps.some((gap) => parts.includes(gap.blocks));
  return (
    <section aria-labelledby="costs">
      <Heading id="costs">What is left after costs</Heading>
      <table className="mt-5 w-full tabular-nums text-zinc-300">
        <tbody>
          <Line name="Ads and deals" amount={usd(month.revenue)} partly={!month.complete} />
          <Line name="Costs that vary with the work" amount={cost(variable)} partly={missing("contribution")} />
          <Line name="Contribution" amount={contribution} moved={change?.contribution} sum />
          <Line name="Fixed costs" amount={cost(fixed)} partly={missing("contribution", "operating_result")} />
          <Line name="Operating result" amount={operating_result} moved={change?.operating_result} sum />
        </tbody>
      </table>
      {unallocated > BigInt(0) ? (
        <p className="mt-3 text-sm text-zinc-400">
          Not counted above: {usd(unallocated)} of costs that are not split between AKIC and other work yet.
        </p>
      ) : null}
    </section>
  );
}

interface LineProps {
  name: string;
  amount: string | bigint | null;
  /** The amount is only what is known. */
  partly?: boolean;
  moved?: bigint | null;
  sum?: boolean;
}

function Line({ name, amount, partly, moved, sum }: LineProps) {
  return (
    <tr className={sum ? "border-t border-zinc-600 text-zinc-50" : ""}>
      <th scope="row" className={`text-left ${sum ? "pb-4 pt-2 font-medium" : "py-1.5 font-normal"}`}>
        {name}
        {partly ? <span className="text-zinc-400"> known so far</span> : null}
        {moved == null ? null : <span className="font-normal text-zinc-400"> {usd(moved, { signed: true })} since the start</span>}
      </th>
      <td className={`whitespace-nowrap text-right align-top ${sum ? "pb-4 pt-2 font-medium" : "py-1.5"}`}>
        {amount === null ? <span className="font-normal text-zinc-400">not known yet</span> : typeof amount === "bigint" ? usd(amount) : amount}
      </td>
    </tr>
  );
}

function Sources({ report }: { report: Report }) {
  const gaps = report.window?.gaps ?? [];
  return (
    <section aria-labelledby="sources">
      <Heading id="sources">Where the figures come from</Heading>
      <ul className="mt-5 space-y-2.5 text-zinc-300">
        {report.sources.map((source) => (
          <li key={source.text} className="flex gap-2.5">
            {source.late ? <Late /> : <Fine />}
            <span className="first-letter:uppercase">{source.text}</span>
          </li>
        ))}
      </ul>
      {gaps.length > 0 ? (
        <>
          <h3 className="mt-8 font-medium text-zinc-100">Missing in these 30 days</h3>
          <ul className="mt-3 space-y-2.5 text-zinc-300">
            {gaps.map((gap) => (
              <li key={gap.text} className="first-letter:uppercase">
                {gap.text} <span className="text-zinc-400">{HOLDS_BACK[gap.blocks]}</span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}

function Tests({ tests }: { tests: NonNullable<Feed["tests"]> }) {
  return (
    <section aria-labelledby="tests" className="mt-20 max-w-3xl">
      <Heading id="tests">Tests</Heading>
      {tests.items.length === 0 ? (
        <p className="mt-5 text-zinc-300">No tests are running.</p>
      ) : (
        <ul className="mt-5 space-y-4 text-zinc-300">
          {tests.items.map((test) => (
            <li key={test.alias}>
              <p className="font-medium text-zinc-100">{test.name}</p>
              <p>{test.text}</p>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-sm text-zinc-400">As of the review of {shortDay(tests.friday)}.</p>
    </section>
  );
}

function Fridays({ fridays }: { fridays: Feed["fridays"] }) {
  return (
    <section aria-labelledby="fridays" className="mt-20 max-w-3xl">
      <Heading id="fridays">Friday reviews</Heading>
      <div className="mt-5 border-b border-zinc-800">
        {fridays.map(({ friday, text }) => (
          <details key={friday} className="border-t border-zinc-800">
            <summary className="cursor-pointer py-3 text-zinc-200 hover:text-white">{shortDay(friday)}</summary>
            <p className="whitespace-pre-line pb-5 leading-relaxed text-zinc-300">{text}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
