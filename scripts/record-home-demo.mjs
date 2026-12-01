// Records the homepage's "between elections" demo: someone going through a real past ballot.
// Shown on / when no election is coming up (components/home/PastBallotDemo.tsx). Re-record after each
// election so the clip shows the newest ballot, and update DEMO in that component to match.
//
// Record from a production build (`next build && next start`) seeded from data/elections (real ballot data
// only; no voter guides, so no community tallies appear). Run it from a folder that has `playwright` and
// `@bobbyinfj/walkthrough` installed (kit package, GitHub Packages), with ffmpeg on the PATH:
//   node scripts/record-home-demo.mjs http://localhost:3141 public/demo
//
// The taps stay neutral: "no clue yet" and Next. No pick and no card about one candidate, so the homepage
// never looks like it favors anyone.
import { chromium } from "playwright";
import { createRecorder, encode, install } from "@bobbyinfj/walkthrough";

const [base = "http://localhost:3000", outDir = "public/demo"] = process.argv.slice(2);
const BALLOT = "/elections/ca-general-2026?city=monterey-park";

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await install(ctx);
const page = await ctx.newPage();
await page.goto(base + BALLOT, { waitUntil: "networkidle" });
const wt = createRecorder(page);

wt.start();
await wt.caption("A real ballot: Monterey Park, November 3, 2026");
await wt.tap(page.getByRole("button", { name: /one contest at a time/ }).or(page.getByRole("link", { name: /one contest at a time/ })).first());
await page.waitForLoadState("networkidle");
await wt.caption("One contest at a time: what the job does, and where that came from");
await wt.tap(page.getByRole("button", { name: /^No clue yet on/ }).first());
await wt.caption("Not sure yet? Mark it and come back. It saves as you go.");
await wt.tap(page.locator("div:has(> button:has-text(\"Back\"))").first().getByRole("button", { name: /^Next\b/ }).last());
await wt.caption("Then on to the next contest");
const frames = await wt.stop();
await browser.close();

const out = await encode(frames, { outDir, name: "past-ballot", width: 390 * 2 });
console.log(out);
