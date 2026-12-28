"use client";

// Between elections the homepage has nothing to open, so it shows someone going through the last real
// ballot (owner, 2026-11-30: "an animation demo of a past election ballot and someone using it,
// lightweight, like those gifs"). The clip is recorded from real bundle data by scripts/record-home-demo.mjs;
// re-record it after each election and update DEMO to match. Only neutral taps are shown (no picks).
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Pause, Play } from "lucide-react";

export const DEMO = {
  video: "/demo/past-ballot.mp4",
  poster: "/demo/past-ballot.poster.webp",
  href: "/elections/ca-general-2026?city=monterey-park",
  ballot: "Monterey Park, CA",
  date: "November 3, 2026",
} as const;

export default function PastBallotDemo() {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  // Plays on its own unless the visitor asked for less motion; either way it can be paused or played.
  useEffect(() => {
    const v = ref.current;
    if (!v || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    v.play().then(() => setPlaying(true), () => setPlaying(false));
  }, []);

  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) v.play().then(() => setPlaying(true), () => setPlaying(false));
    else { v.pause(); setPlaying(false); }
  };

  return (
    <section aria-labelledby="past-ballot-demo" className="flex flex-col items-center gap-6 md:flex-row md:items-start">
      <div className="order-2 flex w-full max-w-[240px] shrink-0 flex-col items-center gap-2 md:order-1 md:max-w-[280px]">
        <div className="w-full overflow-hidden rounded-[2rem] border-8 border-gray-800 bg-gray-800 shadow-xl">
          <video
            ref={ref}
            src={DEMO.video}
            poster={DEMO.poster}
            muted
            loop
            playsInline
            preload="metadata"
            width={390}
            height={844}
            className="block h-auto w-full rounded-[1.4rem] bg-white"
            aria-label={`A short silent clip: going through the ${DEMO.date} ${DEMO.ballot} ballot one contest at a time and marking one "no clue yet"`}
          />
        </div>
        <button type="button" onClick={toggle} className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm text-gray-600 hover:bg-gray-100 hover:text-gray-900">
          {playing ? <Pause className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
          {playing ? "Pause the demo" : "Play the demo"}
        </button>
      </div>
      <div className="order-1 max-w-md text-center md:order-2 md:pt-6 md:text-left">
        <h3 id="past-ballot-demo" className="mb-3 text-2xl font-semibold text-gray-800">No upcoming ballots here yet</h3>
        <p className="mb-4 text-gray-600">
          Meanwhile, here&apos;s how the last one worked: the {DEMO.date} ballot for {DEMO.ballot}. Go through it one contest at a time, see what each job does and where that came from, and mark what you&apos;re not sure about yet. Your picks save as you go.
        </p>
        <Link href={DEMO.href} className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700">
          Try that ballot <ArrowRight className="h-4 w-4" />
        </Link>
        <p className="mt-3 text-sm text-gray-500">That election is over. This is to look around, not to vote.</p>
      </div>
    </section>
  );
}
