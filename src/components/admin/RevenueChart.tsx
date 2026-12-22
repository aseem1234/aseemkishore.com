import { frame, strokes, type Mark } from "@/lib/admin/chart";
import { dollars, usd, type Point, type Report } from "@/lib/admin/feed";
import { shortDay } from "@/lib/admin/words";

const percent = (value: number) => `${value}%`;

/**
 * The revenue of 30 days, day by day, on its way to the goal at day 90. Drawn on the server:
 * the lines are one stretched SVG, everything with text is HTML on top of it.
 */
export default function RevenueChart({ history, report }: { history: Point[]; report: Report }) {
  const marks: Mark[] = history.map((point) => ({
    day: point.last_day,
    value: dollars(point.revenue),
    complete: point.complete,
  }));
  const { operating_start: start, target } = report;
  const baseline = report.baseline?.complete ? report.baseline : null;
  const levels = [baseline?.revenue, target?.lower, target?.upper].flatMap((level) => (level == null ? [] : [dollars(level)]));
  const plot = frame(marks, { start, levels });
  const lines = strokes(marks, plot);
  const last = history[history.length - 1];
  const [x, y] = [plot.x(last.last_day), plot.y(dollars(last.revenue))];
  // Near the right edge the amount stands above or below the point, where the line does not run.
  const beside = x <= 60;
  const nearby = marks.map((mark) => ({ x: plot.x(mark.day), y: plot.y(mark.value) })).filter((mark) => mark.x > x - 25);
  const above = y > 90 || (y > 12 && nearby.reduce((sum, mark) => sum + mark.y, 0) / nearby.length >= y);
  const goal = target && start && plot.end && {
    left: plot.x(start),
    right: plot.x(plot.end),
    top: plot.y(dollars(target.upper)),
    bottom: plot.y(dollars(target.lower)),
    name: `Goal by ${shortDay(plot.end)}`,
    amounts: `${usd(target.lower)} to ${usd(target.upper)}`,
  };

  return (
    <figure>
      <figcaption className="text-xl font-semibold text-zinc-50">Revenue of the 30 days up to each day</figcaption>
      <div className="mt-8 pb-8 pl-16 pr-4 lg:pr-44">
        <div className="relative h-64 sm:h-80">
          {plot.amounts.map((amount) => (
            <div key={amount} className="absolute inset-x-0 border-t border-[#26262b]" style={{ top: percent(plot.y(amount)) }}>
              <span className="absolute right-full -translate-y-1/2 pr-3 text-xs tabular-nums text-zinc-400">
                ${amount.toLocaleString("en-US")}
              </span>
            </div>
          ))}
          {plot.days.map((day, index) => (
            <span
              key={day}
              className={`absolute top-full mt-2 -translate-x-1/2 whitespace-nowrap text-xs text-zinc-400 ${(plot.days.length - 1 - index) % 2 ? "hidden sm:inline" : ""}`}
              style={{ left: percent(plot.x(day)) }}
            >
              {shortDay(day)}
            </span>
          ))}

          {start ? (
            <div className="absolute inset-y-0 border-l border-zinc-600" style={{ left: percent(plot.x(start)) }}>
              <span className="absolute bottom-1 left-2 whitespace-nowrap text-xs text-zinc-400">Start, {shortDay(start)}</span>
            </div>
          ) : null}

          {goal ? (
            <>
              <div
                className="absolute rounded-r-sm border-r-4 border-[var(--good)] bg-[var(--good)]/15"
                style={{
                  left: percent(goal.left),
                  right: percent(100 - goal.right),
                  top: percent(goal.top),
                  bottom: percent(100 - goal.bottom),
                }}
              />
              <Beside at={(goal.top + goal.bottom) / 2} name={goal.name} amount={goal.amounts} />
            </>
          ) : null}
          {baseline ? (
            <Beside at={plot.y(dollars(baseline.revenue))} name="Before the start" amount={usd(baseline.revenue)} />
          ) : null}

          <svg className="absolute inset-0 h-full w-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <g fill="none" vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeLinejoin="round">
              {baseline ? (
                <path
                  d={`M0 ${plot.y(dollars(baseline.revenue))}H100`}
                  stroke="#9c9c9c"
                  strokeWidth="1.5"
                  strokeDasharray="6 6"
                  vectorEffect="non-scaling-stroke"
                />
              ) : null}
              {lines.map((line) => (
                <path
                  key={line.path}
                  d={line.path}
                  stroke={line.complete ? "#efefef" : "#85858c"}
                  strokeWidth={line.complete ? 2.5 : 1.5}
                  vectorEffect="non-scaling-stroke"
                />
              ))}
            </g>
          </svg>

          <div className="absolute" style={{ left: percent(x), top: percent(y) }}>
            <span
              className={`absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-[var(--background)] ${last.complete ? "bg-[#efefef]" : "bg-[#85858c]"}`}
            />
            <span
              className={`absolute whitespace-nowrap rounded bg-[var(--background)]/80 px-1.5 text-lg font-semibold text-zinc-50 ${beside ? "left-3 -translate-y-1/2" : above ? "bottom-2.5 right-0" : "right-0 top-2.5"}`}
            >
              {usd(last.revenue)}
              {last.complete ? null : <span className="hidden text-sm font-normal text-zinc-400 sm:inline"> known so far</span>}
            </span>
          </div>

          {history.map((point, index) => (
            <Tip key={point.last_day} point={point} x={plot.x(point.last_day)} y={plot.y(marks[index].value)} width={plot.step} />
          ))}
        </div>
      </div>

      <ul className="flex flex-wrap gap-x-8 gap-y-2 text-sm text-zinc-400">
        <Key swatch="h-0.5 bg-[#efefef]">Ads and deals together</Key>
        {lines.some((line) => !line.complete) ? (
          <Key swatch="h-px bg-[#85858c]">Only what is known, because something is missing</Key>
        ) : null}
        {baseline ? (
          <Key swatch="border-t-2 border-dashed border-[#9c9c9c]" narrow>
            Before the start: {usd(baseline.revenue)}
          </Key>
        ) : null}
        {goal ? (
          <Key swatch="h-3 border-r-4 border-[var(--good)] bg-[var(--good)]/20" narrow>
            {goal.name}: {goal.amounts}
          </Key>
        ) : null}
      </ul>
      <Figures history={history} />
    </figure>
  );
}

/** A name to the right of the chart. On small screens the key below says the same. */
const Beside = ({ at, name, amount }: { at: number; name: string; amount: string }) => (
  <p className="absolute left-full hidden -translate-y-1/2 whitespace-nowrap pl-3 text-sm leading-tight text-zinc-400 lg:block" style={{ top: percent(at) }}>
    {name}
    <br />
    <span className="font-medium text-zinc-100">{amount}</span>
  </p>
);

const Key = ({ swatch, narrow, children }: { swatch: string; narrow?: boolean; children: React.ReactNode }) => (
  <li className={`flex items-center gap-2.5 ${narrow ? "lg:hidden" : ""}`}>
    <span className={`w-6 shrink-0 ${swatch}`} aria-hidden="true" />
    <span>{children}</span>
  </li>
);

/** What one day says when somebody points at it. */
function Tip({ point, x, y, width }: { point: Point; x: number; y: number; width: number }) {
  const side = x < 20 ? "left-0" : x > 80 ? "right-0" : "left-1/2 -translate-x-1/2";
  return (
    <div className="group absolute inset-y-0 -translate-x-1/2" style={{ left: percent(x), width: percent(width) }} aria-hidden="true">
      <span className="absolute inset-y-0 left-1/2 hidden border-l border-zinc-500 group-hover:block" />
      <div
        className={`pointer-events-none absolute z-10 hidden w-max rounded-lg border border-zinc-700 bg-[#17171d] px-3.5 py-2.5 text-sm text-zinc-300 shadow-lg group-hover:block ${side}`}
        style={y > 45 ? { bottom: percent(104 - y) } : { top: percent(y + 6) }}
      >
        <p className="text-zinc-400">30 days to {shortDay(point.last_day)}</p>
        <p className="text-base font-semibold text-zinc-50">{usd(point.revenue)}</p>
        <p>
          Ads {usd(point.ads)}, deals {usd(point.deals)}
        </p>
        {point.complete ? null : <p className="text-zinc-400">Known so far, something is missing</p>}
      </div>
    </div>
  );
}

function Figures({ history }: { history: Point[] }) {
  return (
    <details className="mt-4 text-sm">
      <summary className="w-fit cursor-pointer text-zinc-400 hover:text-zinc-200">All days as a table</summary>
      <div className="mt-3 max-h-80 max-w-xl overflow-auto border-y border-zinc-800">
        <table className="w-full tabular-nums">
          <thead className="sticky top-0 bg-[var(--background)] text-left text-zinc-400">
            <tr>
              <th className="py-2 pr-4 font-medium">30 days to</th>
              <th className="py-2 pr-4 text-right font-medium">Revenue</th>
              <th className="py-2 pr-4 text-right font-medium">Ads</th>
              <th className="py-2 pr-4 text-right font-medium">Deals</th>
              <th className="py-2 font-medium">Complete</th>
            </tr>
          </thead>
          <tbody className="text-zinc-300">
            {[...history].reverse().map((point) => (
              <tr key={point.last_day} className="border-t border-zinc-800/70">
                <td className="py-1.5 pr-4">{shortDay(point.last_day)}</td>
                <td className="py-1.5 pr-4 text-right text-zinc-50">{usd(point.revenue)}</td>
                <td className="py-1.5 pr-4 text-right">{usd(point.ads)}</td>
                <td className="py-1.5 pr-4 text-right">{usd(point.deals)}</td>
                <td className="py-1.5">{point.complete ? "yes" : "no, only what is known"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
