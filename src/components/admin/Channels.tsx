import Heading from "@/components/admin/Heading";
import { progress } from "@/lib/admin/chart";
import { usd, type Youtube } from "@/lib/admin/feed";
import { shortDay } from "@/lib/admin/words";

const plain = (count: number) => count.toLocaleString("en-US");

/** How far each channel is from being allowed to show ads, and what the others earn. */
export default function Channels({ youtube: { channels, needs, counted_on } }: { youtube: Youtube }) {
  return (
    <section aria-labelledby="youtube" className="mt-20">
      <Heading id="youtube">YouTube</Heading>
      <p className="mt-4 max-w-2xl leading-relaxed text-zinc-400">
        A channel may show ads with {plain(needs.subscribers)} subscribers and either {plain(needs.hours)} hours of long videos
        watched in a year or {plain(needs.shorts_views)} Shorts views in 90 days. The bar shows how much of that is reached.
      </p>
      <ul className="mt-6">
        {channels.map((channel) => {
          const reached = channel.state === "growing" || channel.state === "ready" ? progress(channel, needs) : null;
          return (
            <li key={channel.name} className="grid gap-x-10 gap-y-1 border-t border-zinc-800 py-5 md:grid-cols-[15rem_1fr]">
              <h3 className="text-lg font-semibold text-zinc-50">{channel.name}</h3>
              <div className="text-zinc-300">
                {reached === null ? null : (
                  <div className="mb-2.5 mt-2.5 h-2 max-w-xl rounded-sm bg-zinc-800" aria-hidden="true">
                    <div className="h-full min-w-0.5 rounded-sm bg-zinc-400" style={{ width: `${reached * 100}%` }} />
                  </div>
                )}
                <p className="first-letter:uppercase">{channel.text}</p>
                {channel.income ? (
                  <p>
                    {usd(channel.income.amount)} estimated income in the 30 days to {shortDay(channel.income.last_day)}. This is not
                    part of the total above.
                  </p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="text-sm text-zinc-400">Counted on {shortDay(counted_on)}.</p>
    </section>
  );
}
