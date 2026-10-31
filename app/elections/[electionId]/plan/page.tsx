import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatElectionDate } from "@/lib/format";
import { badgesFrom } from "@/lib/scorecard";
import { cityPagesOf, matchesSelection } from "@/lib/districts";
import { defaultKeyFor, getViewer } from "@/lib/owner";
import { planFor, TIERS } from "@/lib/plan";
import { BallotHeader, outlineButton } from "@/components/ballot/Paper";
import { contestDomId, isMeasure, isSettled, navLabel, orderForBallot, pickLabel, toStatus, type BallotItem, type ChoiceValue } from "@/components/ballot/ballot";
import PlanList, { type PlanListTier } from "@/components/plan/PlanList";
import { MEASURE_TOPICS } from "@/lib/measureTopics";

interface Props {
  params: Promise<{ electionId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

// "Plan your ballot": every contest sorted by where your time goes furthest (lib/plan.ts), with
// your picks so far. Deciding happens on the ballot; each row links to its contest there.
export default async function PlanPage({ params, searchParams }: Props) {
  const { electionId } = await params;
  const cityParam = (await searchParams).city;
  const election = await prisma.election.findUnique({
    where: { id: electionId },
    include: {
      jurisdiction: true,
      ballots: {
        select: {
          id: true, number: true, title: true, description: true, type: true, options: true, metadata: true,
          districtType: true, districtCode: true,
          office: { select: { id: true, district: true, candidates: { select: { id: true, name: true, party: true, incumbent: true } } } },
        },
      },
    },
  });
  if (!election) notFound();

  const cityPages = cityPagesOf(election.metadata);
  const city = typeof cityParam === "string" && cityPages[cityParam] ? cityParam : null;
  if (Object.keys(cityPages).length > 0 && !city) {
    return (
      <div className="container mx-auto max-w-4xl space-y-4 px-4 py-8">
        <BallotHeader electionId={electionId} date={formatElectionDate(election.electionDate)} title="Which city do you vote in?">
          <div className="mt-3 flex flex-wrap gap-2">
            {Object.entries(cityPages).map(([id, page]) => (
              <Link key={id} href={`/elections/${electionId}/plan?city=${id}`} className={outlineButton}>
                {page.title}
              </Link>
            ))}
          </div>
        </BallotHeader>
      </div>
    );
  }

  const viewer = await getViewer();
  const [guide, templates] = await Promise.all([
    prisma.guide.findUnique({
      where: { defaultKey: defaultKeyFor(viewer, electionId) },
      select: { choices: { select: { ballotId: true, selection: true, notes: true, status: true, marks: true, candidateNotes: true } } },
    }),
    prisma.guide.findMany({
      where: { electionId, isTemplate: true, visibility: "public" },
      select: { title: true, metadata: true, choices: { select: { ballotId: true, selection: true, sourceUrl: true, notes: true } } },
    }),
  ]);
  const choices: Record<string, ChoiceValue> = Object.fromEntries(
    (guide?.choices ?? []).map((c) => [
      c.ballotId,
      { selection: c.selection, notes: c.notes ?? undefined, status: toStatus(c.status), marks: (c.marks as ChoiceValue["marks"]) ?? undefined },
    ]),
  );
  const items = orderForBallot(election.ballots.filter((b) => !city || matchesSelection(b, { city })));
  const ballotHref = `/elections/${electionId}${city ? `?city=${city}` : ""}`;
  const plan = planFor(items, badgesFrom(templates));
  const tiers: PlanListTier[] = plan.map(({ tier, rows }) => ({
    ...TIERS.find((t) => t.tier === tier)!,
    rows: rows.map((r) => {
      const choice = choices[r.item.id];
      return {
        id: r.item.id,
        label: planLabel(r.item),
        href: `${ballotHref}#${contestDomId(r.item)}`,
        reasons: r.reasons,
        stakes: r.stakes && { grade: r.stakes.grade, money: r.stakes.money?.plain ?? null },
        affects: r.affects,
        pick: choice ? pickLabel(choice, r.item) : null,
        settled: isSettled(choice),
        somePlaces: r.somePlaces,
      };
    }),
  }));
  const title = city ? cityPages[city].title : election.title;

  return (
    <div className="container mx-auto max-w-4xl space-y-4 px-4 py-8">
      <BallotHeader
        electionId={electionId}
        date={formatElectionDate(election.electionDate)}
        title={`Plan your ballot: ${title}`}
        place={election.jurisdiction.name}
        aside={
          <Link href={ballotHref} className={outlineButton}>
            Back to my ballot
          </Link>
        }
      >
        <p className="mt-2 max-w-3xl text-sm">
          Every contest on your ballot, sorted by where your time goes furthest. Start at the top and stop whenever you like;
          click a contest to decide it on your ballot, and it&apos;s marked here. The order comes from a few written rules
          (below), never from a contest&apos;s topic or which side is right.
        </p>
      </BallotHeader>

      <PlanList electionId={electionId} tiers={tiers} />

      <section className="border-[1.5px] border-ballot-ink bg-ballot-paper p-4 font-sans text-sm" id="how">
        <h2 className="font-bold">How this list is sorted</h2>
        <ul className="mt-1 list-disc space-y-1 pl-5">
          <li>
            <strong>Quick calls:</strong> races with only one candidate, where your vote can&apos;t change who wins, and judges the
            state&apos;s evaluation commission found meet performance standards (voters almost always keep them; a judge it found
            doesn&apos;t meet them moves up).
          </li>
          <li>
            <strong>Worth a closer look:</strong> ballot measures, because they change the law directly, in order of their{" "}
            <Link href="/how-we-score#stakes" className="text-blue-700 underline">stakes grade</Link>, with measures that depend on
            each other kept together. Then contested local races, where fewer voters decide.
          </li>
          <li>
            <strong>A few minutes:</strong> contested state and federal races.
          </li>
          <li>
            &ldquo;Affects everyone&rdquo; and &ldquo;Affects some people&rdquo; lines are our summary of the official analysis
            (Colorado so far), each with its source. They say who a measure reaches, not how much it should matter to you.
          </li>
        </ul>
      </section>
    </div>
  );
}

// "Amendment 87 (CONSTITUTIONAL): Income tax"; a measure with no topic word gets its title
function planLabel(item: BallotItem): string {
  const label = navLabel(item);
  const extra = MEASURE_TOPICS[item.id] ?? (isMeasure(item) && item.type !== "retention" && !label.includes(item.title) ? item.title : null);
  return extra ? `${label}: ${extra}` : label;
}
