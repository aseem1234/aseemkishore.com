import Heading from "@/components/admin/Heading";
import { dollars, usd, type Site } from "@/lib/admin/feed";

/** What each site earned, on one common scale, and what moved since the start. */
export default function SiteList({ sites }: { sites: Site[] }) {
  const longest = Math.max(1, ...sites.map((site) => Math.max(0, dollars(site.ads)) + Math.max(0, dollars(site.deals))));
  const widest = Math.max(1, ...sites.map((site) => Math.abs(dollars(site.change ?? BigInt(0)))));
  const compared = sites.some((site) => site.change !== null);
  return (
    <section aria-labelledby="sites" className="mt-20">
      <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2">
        <Heading id="sites">By site</Heading>
        <ul className="flex gap-6 text-sm text-zinc-400">
          {(["ads", "deals"] as const).map((part) => (
            <li key={part} className="flex items-center gap-2">
              <span className="h-2 w-4 rounded-sm" style={{ background: `var(--${part})` }} aria-hidden="true" />
              {part === "ads" ? "Ads" : "Deals"}
            </li>
          ))}
        </ul>
      </div>
      <ul className="mt-4">
        {sites.map((site) => (
          <li key={site.site} className="grid gap-x-10 gap-y-2 border-t border-zinc-800 py-5 md:grid-cols-[5rem_1fr_15rem]">
            <h3 className="text-lg font-semibold text-zinc-50">{site.name}</h3>
            <div>
              <div className="mt-2 flex h-2 gap-0.5" aria-hidden="true">
                <Bar part="ads" share={dollars(site.ads) / longest} />
                <Bar part="deals" share={dollars(site.deals) / longest} />
              </div>
              <p className="mt-2.5 text-zinc-300">
                {adsText(site)}, {dealsText(site)}
              </p>
            </div>
            {compared ? <Moved site={site} widest={widest} /> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

const Bar = ({ part, share }: { part: "ads" | "deals"; share: number }) =>
  share > 0 ? <span className="min-w-0.5 rounded-sm" style={{ width: `${share * 100}%`, background: `var(--${part})` }} /> : null;

const adsText = ({ ads, ads_state }: Site): string =>
  ads_state === "none" ? "no ads" : ads_state === "known" ? `ads ${usd(ads)}` : `ads ${usd(ads)} known so far`;

const dealsText = ({ deals, deals_known, orders }: Site): string =>
  `deals ${usd(deals)}${deals_known ? "" : " known so far"}${orders > 0 ? ` from ${orders} ${orders === 1 ? "order" : "orders"}` : ""}`;

/** The change as a bar to the left or right of zero, with its reasons as the report words them. */
function Moved({ site: { change, why }, widest }: { site: Site; widest: number }) {
  if (change === null) return <p className="text-zinc-400">Change not known yet</p>;
  const share = (dollars(change) / widest) * 50;
  return (
    <div>
      <p className="flex items-center gap-4 text-zinc-50">
        <span className="w-20 tabular-nums">{change === BigInt(0) ? "no change" : usd(change, { signed: true })}</span>
        <span className="relative h-2 flex-1" aria-hidden="true">
          <span className="absolute -inset-y-1 left-1/2 border-l border-zinc-600" />
          <span
            className="absolute inset-y-0 rounded-sm bg-zinc-400"
            style={share < 0 ? { right: "50%", width: `${-share}%` } : { left: "50%", width: `${share}%` }}
          />
        </span>
      </p>
      {why ? <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">{why}</p> : null}
    </div>
  );
}
