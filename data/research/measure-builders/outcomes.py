# Builds data/measures/outcomes.json: what happens if Yes wins and if No wins, one plain sentence
# each, for every ballot measure in data/elections (read through lib/measureOutcomes.ts; shown in
# each measure's info panel, the Review sheet and the text exports).
#
# Rules:
#   - Written by us (an LLM drafts, a person checks) from the measure's official text: the ballot
#     question, plus the official analysis's "A yes/no vote means" lines where the bundle has them
#     (CO Blue Book, CA Legislative Analyst). Shown as a Voter Guider summary with that source.
#   - Same shape on both sides: what changes, or what stays, concretely. Numbers from the official
#     text only. No adjectives either campaign would pick. Don't say who supports what.
#   - Keep the qualifiers that change what a number means: a tax that raises "$X annually and any
#     additional amount thereafter" grows, so never write "up to $X a year" (a test checks).
#   - Judicial retention questions use one template per state, from the sourced facts in
#     data/glossary/offices.json (co-judge-retention, ca-justice-retention).
#   - The build fails if a measure in any bundle has no entry, or an entry has no measure.
#
# Usage: python3 outcomes.py
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]

WRITTEN = {
    # Colorado (Blue Book "A yes/no vote means" + ballot question)
    'co26-m-amendment-81': (
        'Law enforcement must notify the Department of Homeland Security when someone charged with a violent crime, or with any crime after a prior felony conviction, can\'t be confirmed to be in the U.S. lawfully.',
        'Current law stays: police can cooperate with federal immigration authorities on some criminal matters, state and local involvement in civil immigration enforcement stays limited, and no such notice is required.',
    ),
    'co26-m-amendment-82': (
        'The Colorado Constitution gains a right for homes and businesses to buy natural gas for cooking and heating, and for utilities to sell it.',
        'No new constitutional right; buying and selling natural gas stays governed by current laws and regulations.',
    ),
    'co26-m-amendment-83': (
        'The Colorado Constitution gains a right to hunt and fish by traditional methods and makes them the preferred way to manage wildlife, while the state can still regulate them.',
        'No constitutional right is added; hunting and fishing continue as allowed under existing state and federal law.',
    ),
    'co26-m-amendment-84': (
        'Mail ballots in federal and state elections must include the last four digits of your Social Security number, or your Colorado driver\'s license or ID number, as well as your signature, or they aren\'t counted until the problem is fixed.',
        'Mail ballots keep being verified by signature alone.',
    ),
    'co26-m-amendment-85': (
        'Every state and local ballot question must be written in plain language at no more than an 8th-grade reading level.',
        'Ballot titles must still be in plain language, but with no set reading level.',
    ),
    'co26-m-amendment-86': (
        'Changing Colorado\'s congressional map between census years needs the independent redistricting commission and the state Supreme Court to approve, at least three public meetings, and no purposeful favoring of a party.',
        'The commission keeps redrawing the map every ten years, with no new rules for changes in between.',
    ),
    'co26-m-amendment-87': (
        'Colorado replaces its flat 4.4% income tax with graduated rates, lower than now on taxable income up to $100,000 and higher above $500,000, raising about $2.7 billion a year for K-12 schools, health care and child care, kept outside the state\'s revenue limit.',
        'The constitution keeps requiring one flat income tax rate for everyone (now 4.4%).',
    ),
    'co26-m-proposition-nn': (
        'The state keeps some or all of the money it would otherwise refund to taxpayers under TABOR, and spends it on K-12 schools (teacher pay, class sizes, career courses), programs for children, and other purposes.',
        'TABOR refunds continue as now, and funding for schools and children\'s programs stays at current levels.',
    ),
    'co26-m-proposition-132': (
        'Possessing any amount of fentanyl becomes a felony, distributing any amount carries a mandatory minimum of 8 years in prison, and some options to reduce these penalties end.',
        'Possessing small amounts of fentanyl stays a misdemeanor, distribution penalties stay tiered by amount, and options to reduce penalties remain.',
    ),
    'co26-m-proposition-133': (
        'Child sex trafficking carries life in prison without parole, and buying sex with a minor counts as trafficking.',
        'Child sex trafficking keeps its current penalty of 8 to 48 years in prison plus mandatory parole.',
    ),
    'co26-m-proposition-134': (
        'Every K-12 and college team, intramurals included, is designated male, female or coed by biological sex, and students may play only on their sex\'s team or a coed one (girls may join a boys\' team when there\'s no girls\' team).',
        'Schools, districts and athletic associations keep setting their own eligibility policies under current state and federal law.',
    ),
    'co26-m-proposition-135': (
        'Surgery to change a minor\'s biological sex characteristics is banned, and government funds and insurance can\'t pay for it.',
        'Current Colorado law stays, which protects minors\' access to these surgeries and lets public and private insurance pay for them.',
    ),
    'co26-m-proposition-136': (
        'State law caps the income tax rate at today\'s 4.4% for individuals and corporations.',
        'The rate stays 4.4%, with no cap written into state law.',
    ),
    'co26-m-proposition-137': (
        'Part of the existing state sales tax on sporting goods goes to water, land and forest conservation, wildfire prevention and outdoor recreation, outside the state\'s revenue limit.',
        'That sales tax money stays in the general budget under the revenue limit, spent as the legislature decides or refunded to taxpayers.',
    ),
    'co26-m-larimer-1a': (
        'Larimer County adds a 0.3% sales tax (30 cents per $100; groceries, gas, diapers and prescriptions exempt) with no end date, raising about $34.5 million in its first year (2027) and more as sales grow, for wildfire and watershed protection, roads, parks, public safety and other county needs.',
        'No new county sales tax.',
    ),
    'co26-m-frprd-7a': (
        'The rail district adds a 0.333% sales tax (about 33 cents per $100) with no end date, raising $295 million in its first year and more as sales grow, and borrows $580 million ($785 million to repay), to build and run passenger rail from Pueblo to Fort Collins.',
        'No rail district sales tax or borrowing.',
    ),
    # Washington (ballot question; the state's explanatory statement is in the bundle's description)
    'wa26-m-ip26-645': (
        'Washington\'s 9.9% tax on individual income over $1 million is repealed and taxes on individual income are banned; the state expects less money for schools, colleges and health care.',
        'The 9.9% tax on income over $1 million stays.',
    ),
    'wa26-m-il26-001': (
        'The parents\' rights law for public-school families goes back to the version passed in 2024, undoing the 2025 amendments.',
        'The parents\' rights law stays as amended in 2025.',
    ),
    'wa26-m-seattle-prop-1': (
        'Seattle\'s transit sales tax becomes 0.3% for up to ten years, replacing the 0.15% tax that expires March 31, 2027, for more frequent bus service, fare programs and other transit projects.',
        'The current 0.15% transit sales tax expires March 31, 2027, with nothing from this measure to replace it.',
    ),
    'wa26-m-il26-638': (
        'Students the measure defines as biologically male can\'t compete in certain girls\' school sports, with sex verified by the students\' health care providers.',
        'Current state law and school athletics rules on who can play stay in place.',
    ),
    # California (Legislative Analyst's "A yes/no vote on this measure means" + ballot label)
    'ca26-m-prop-1': (
        'The state can borrow $11.25 billion for affordable housing and veterans\' home loans, costing about $500 million to $600 million a year for about 25 years to repay.',
        'The state doesn\'t borrow the $11.25 billion.',
    ),
    'ca26-m-prop-2': (
        'The state must put more into its Rainy Day Fund and keep making extra debt payments for longer, so budget reserves are higher.',
        'The rules for budget reserves and extra debt payments stay as they are.',
    ),
    'ca26-m-prop-3': (
        'The higher income tax rates on high earners (over about $371,000) in place since 2012 become permanent instead of ending in 2031, keeping $5 billion to $15 billion a year, with revenue going to public education.',
        'Those higher rates end in 2031.',
    ),
    'ca26-m-prop-4': (
        'State and local governments may create public financing for candidates\' campaigns, without using money set aside for education, transportation or public safety.',
        'State and most local governments still can\'t publicly fund election campaigns.',
    ),
    'ca26-m-prop-5': (
        'Recall ballots for statewide officers stop asking who should replace them; the seat is filled later by special election or appointment.',
        'Recall ballots keep asking voters to pick a replacement at the same time.',
    ),
    'ca26-m-prop-37': (
        'The state can sell up to $25 billion in bonds, repaid by borrowers rather than the state, for loans covering up to 17% of the price of a new home under about $1.5 million for buyers within income limits.',
        'No new state home-loan program.',
    ),
    'ca26-m-prop-38': (
        'The state can borrow $8.4 billion for immunology research, half to one UC-affiliated nonprofit institute and half to grants, costing about $500 million to $600 million a year for about 20 years.',
        'The state doesn\'t borrow the $8.4 billion.',
    ),
    'ca26-m-prop-39': (
        'Mail ballots without the last four digits of a government ID number on the envelope don\'t count, and in-person voters must show government-issued ID.',
        'Voters keep being identified by their signature.',
    ),
    'ca26-m-prop-40': (
        'People with over $1 billion in assets pay a one-time tax of 5% of their wealth, mostly for health care, bringing in tens of billions of dollars over several years.',
        'No one-time wealth tax.',
    ),
    'ca26-m-prop-41': (
        'State taxes passed after January 1, 2026 that exempt their revenue from the state spending limit are voided, and programs paid for by new special taxes are audited before and after they pass.',
        'The spending limit rules and the State Auditor\'s reviews stay as they are.',
    ),
    'ca26-m-prop-42': (
        'The state can\'t create new taxes on owning personal property (anything but real estate, such as financial assets) or taxes based on past activity, and any passed after January 1, 2026 are voided.',
        'The state keeps the option of creating such taxes.',
    ),
    'ca26-m-prop-43': (
        'Local special taxes proposed by voters need two-thirds approval instead of a majority, starting January 1, 2027.',
        'Voter-proposed local special taxes can still pass with a majority.',
    ),
    'ca26-m-prop-44': (
        'Nonprofit community health centers serving underserved areas must spend at least 90% of their revenue on program services such as patient care, or face penalties.',
        'No new spending requirement for these clinics.',
    ),
    'ca26-m-prop-45': (
        'Most housing, transportation, water and health projects get deadlines for environmental review (CEQA) and for resolving lawsuits, and courts review challenges more narrowly.',
        'Projects keep today\'s environmental review and lawsuit process.',
    ),
    'ca26-m-la-a': (
        'Some county public-safety workers (DA investigators, medical examiners, lifeguards, their supervisors and certain civilian staff) can\'t strike, and disputes with public-safety unions go to binding arbitration.',
        'No charter strike ban or binding arbitration for these county workers.',
    ),
    'ca26-m-la-e': (
        'The county Ethics Commission and ethics office get more independence, with appointments, qualifications, terms and duties set in the charter, and the county\'s commitment to community investment and alternatives to incarceration continues.',
        'The charter\'s rules for the ethics bodies and the community investment commitment don\'t change.',
    ),
    'ca26-m-mp-hom': (
        'Housing (apartments, townhomes, condos, mixed use) becomes allowed in some commercial and industrial areas; no project is approved by this alone, single-family and duplex zones aren\'t affected, and the data center ban stays.',
        'The land use plan stays as it is, without the new housing designation.',
    ),
    'ca26-m-mp-aaa': (
        'The hotel and motel guest tax rises from 13% to 14%, and the short-term rental tax from 13% to 16%, raising about $600,000 a year for city services until voters end it.',
        'Both taxes stay at 13%.',
    ),
}

# Retention: "Shall Judge X of the Colorado Court of Appeals be retained in office?"
CO_TERMS = {'Colorado Supreme Court': 10, 'Colorado Court of Appeals': 8, 'Larimer County Court': 4}
CO_SOURCE = 'https://judicialperformance.colorado.gov/frequently-asked-questions'
CA_SOURCE = 'https://laist.com/news/politics/voter-guides/2026-election-california-general-courts-appeal-justice-la-orange-county'


def retention(m):
    question = (m.get('ballot') or {}).get('question', '')
    co = re.match(r'Shall ((?:Justice|Judge) .+) of the (.+) be retained in office\?$', question)
    if co:
        who, court = co.groups()
        return {
            'yes': f'{who} stays on the {court} for another {CO_TERMS[court]}-year term.',
            'no': f'{who} leaves the {court}, and the governor appoints a replacement from two or three nominees picked by a commission.',
            'source': CO_SOURCE,
        }
    ca = re.match(r'Shall (?:Associate Justice of the Supreme Court|Presiding Justice|Associate Justice) (.+) be elected to the office for the term provided by law\?$', question)
    if ca:
        name = ca.group(1).title()
        court = 'California ' + re.search(r'\((.+)\)', m['title']).group(1)
        return {
            'yes': f'Justice {name} keeps the seat on the {court} for another term.',
            'no': f'Justice {name} leaves the {court}, and the governor appoints a replacement, subject to approval by the Commission on Judicial Appointments.',
            'source': CA_SOURCE,
        }
    raise SystemExit(f'{m["id"]}: retention question not recognized: {question!r}')


def main():
    out, seen = {}, set()
    for path in sorted((ROOT / 'data' / 'elections').glob('*.json')):
        for m in json.loads(path.read_text())['measures']:
            seen.add(m['id'])
            if m['id'].split('-m-')[1].startswith('retain-'):
                out[m['id']] = retention(m)
            elif m['id'] in WRITTEN:
                yes, no = WRITTEN[m['id']]
                out[m['id']] = {'yes': yes, 'no': no, 'source': m['sourceUrl']}
            else:
                raise SystemExit(f'{m["id"]}: no outcome written ({path.name})')
    extra = set(WRITTEN) - seen
    if extra:
        raise SystemExit(f'Outcomes for measures in no bundle: {sorted(extra)}')
    dest = ROOT / 'data' / 'measures' / 'outcomes.json'
    dest.write_text(json.dumps(out, indent=1, ensure_ascii=False, sort_keys=True) + '\n')
    print(f'Wrote {len(out)} measures to {dest.relative_to(ROOT)}')


if __name__ == '__main__':
    main()
