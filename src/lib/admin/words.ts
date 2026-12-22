import { usd, type Answer, type Month, type Report } from "./feed";

/**
 * The sentences of the private page. A missing figure is always called missing, never zero.
 * Sentences that the revenue system wrote itself are passed on word for word.
 */

const ZERO = BigInt(0);
const STALE_MS = 48 * 3_600_000;

const inUtc = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
export const shortDay = (day: string): string => inUtc.format(new Date(`${day}T00:00:00Z`));

const inNewYork = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "America/New_York",
});
export const shortTime = (moment: string): string => `${inNewYork.format(new Date(moment))} in New York`;

export interface Headline {
  title: string;
  lines: string[];
  /** What the owner should know before reading the figures. */
  warnings: string[];
}

export function headline(answer: Answer): Headline {
  if (answer.state === "not_connected") {
    return only("Not connected yet", "GROWTH_DASHBOARD_URL and GROWTH_DASHBOARD_KEY both have to be in the settings of this site.");
  }
  if (answer.state === "silent") {
    return only("No figures right now", `The revenue system gave no usable answer. ${answer.why}`);
  }
  const { mode, report, issued_at } = answer.feed;
  if (mode === "off") return only("The scorecard is switched off", "While it is off, nothing is collected or counted.");
  if (!report) return only("No report yet", "The first daily report has not been built.");
  const warnings: string[] = [];
  if (Date.parse(issued_at) - Date.parse(report.built_at) > STALE_MS) {
    warnings.push(`These figures are from ${shortTime(report.built_at)}. No newer report has been built since.`);
  }
  if (mode === "shadow") warnings.push("This is a trial run. The weekly report is not sent anywhere yet.");
  return { ...figures(report), warnings };
}

const only = (title: string, line: string): Headline => ({ title, lines: [line], warnings: [] });

function figures({ window, growth, change, target, held, baseline }: Report): Omit<Headline, "warnings"> {
  if (!window) return { title: "No figures yet", lines: ["No source has sent a full day."] };
  const known = `${usd(window.revenue)} from ads and deals in the 30 days to ${shortDay(window.last_day)}`;
  if (growth === null || !change || !baseline) {
    return {
      title: "No growth figure yet",
      lines: [
        window.complete ? `${known}.` : `Known so far: ${known}.`,
        ...(held.length > 0 ? [`The growth figure waits for this: ${held.join(", ")}.`] : []),
      ],
    };
  }
  const moved = change.revenue < ZERO ? `${usd(-change.revenue)} less` : `${usd(change.revenue)} more`;
  const lines = [`${known}, ${moved} than in the 30 days before the start.`];
  if (target?.gap) lines.push(`${usd(target.gap)} short of the goal, which begins at ${usd(target.lower)}.`);
  else if (target?.gap === ZERO) lines.push(`The goal is reached. It begins at ${usd(target.lower)}.`);
  lines.push(`${window.final ? "Final result, counted" : "Counted"} through ${window.through}.`);
  if (baseline.was !== null) {
    lines.push(`The month before the start was corrected. It was ${usd(baseline.was)} before.`);
  }
  return { title: growthTitle(growth), lines };
}

function growthTitle(growth: string): string {
  const size = growth.replace(/^[+-]/, "");
  if (/^0(?:\.0+)?%$/.test(size)) return "Level with the start";
  return `${growth.startsWith("-") ? "Down" : "Up"} ${size} since the start`;
}

/** What a gap keeps from being counted. */
export const HOLDS_BACK: Record<Month["gaps"][number]["blocks"], string> = {
  growth: "holds back the growth figure",
  contribution: "holds back the contribution",
  operating_result: "holds back the operating result",
};
