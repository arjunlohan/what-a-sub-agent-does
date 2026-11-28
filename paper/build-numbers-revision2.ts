/**
 * Numbers and tables added in the minor revision (2026-11-25). Kept apart from build-numbers-revision.ts so the numbers
 * of the major revision stay as they were. Values come from three analysis outputs; the run counts per cell of the
 * redundancy measure, the pilot dates and the model slugs are read from the run files themselves:
 *   analysis/revision2-suite-a.json  (analysis/revision2-suite-a.py)   V2N against V2 by domain, the V2N prompt, the
 *                                    contrasts without the pilot-reuse items, escalation and departure by template
 *   analysis/audit2.json             (analysis/audit2_aggregate.py)    namingAgreement, adjudicationPrecedence,
 *                                    censusSecondJudge
 *   analysis/revision-suite-b.json   (analysis/revision-suite-b.ts)    codeWaiting, concerns in failed runs, redundancy
 * Writes paper/gen/numbers-rev2.tex (macros prefixed rw) and paper/gen/rev2-*.tex (tables).
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { CT, int, jl, LBL, MT, p, pct, ROOT, rj, safe } from "./macro-format";

const macros: Record<string, string> = {};
const M = (name: string, value: string | number) => { const k = safe(name); if (k in macros) throw new Error(`duplicate macro ${k}`); macros[k] = String(value); };
const MODELS = ["deepseek", "muse", "sol"];
const tables: Record<string, string> = {};
const k2 = (x: number) => x.toFixed(2);
const CKT: Record<string, string> = { frozen: "F", revised: "R", adjudicated: "A" };

// ---- Suite A (analysis/revision2-suite-a.json)
{
  const R = rj("analysis/revision2-suite-a.json");
  // V2N against V2: all items, summarization, the other four domains (unadjusted exact McNemar)
  const SC: Record<string, string> = { all: "All", summarization: "Summ", otherDomains: "Other" };
  for (const m of MODELS) for (const ck of Object.keys(CKT)) for (const [s, tag] of Object.entries(SC)) {
    const q = R.v2nVsV2[m][ck][s]; const k = `rwVtwoN${MT[m]}${CKT[ck]}${tag}`;
    M(`${k}A`, q.countA); M(`${k}B`, q.countB); M(`${k}N`, q.nPaired); M(`${k}P`, p(q.pExact));
  }
  const vp = R.v2nPrompt;
  if (!vp.briefTextIdentical) throw new Error("V2 and V2N are expected to carry the same brief text");
  M("rwVtwoNHeadChars", vp.headingCharDifference);
  for (const m of MODELS) { const c = Object.keys(vp.byModel[m].promptCharDifference); if (c.length !== 1 || Number(c[0]) !== vp.headingCharDifference) throw new Error(`${m}: prompt character difference is not the heading difference`); }
  { const lo = Math.min(...MODELS.map((m) => vp.byModel[m].inputTokenDifference.min)), hi = Math.max(...MODELS.map((m) => vp.byModel[m].inputTokenDifference.max)); M("rwVtwoNTokLo", lo); M("rwVtwoNTokHi", hi); }
  M("rwSummBriefs", vp.summarizationBriefs.length);
  // the primary departure contrast and the escalation contrast without the items that reuse pilot input material
  const pr = R.pilotReuseExcluded; M("rwPilotKept", pr.keptItems); M("rwPilotExcluded", pr.excludedItems);
  for (const m of MODELS) for (const ck of Object.keys(CKT)) for (const [meas, tag] of [["dev", "Dev"], ["conf", "Esc"]]) {
    const q = pr.contrasts[m][ck][meas]; const k = `rwPilot${MT[m]}${CKT[ck]}${tag}`;
    M(`${k}A`, q.countA); M(`${k}B`, q.countB); M(`${k}P`, p(q.pExact)); if (q.pHolm !== null && q.pHolm !== undefined) M(`${k}Holm`, p(q.pHolm));
  }
  // escalation and departure by template and by domain
  const T = R.templates; M("rwTemplates", T.templates);
  for (const m of MODELS) for (const ck of ["frozen", "adjudicated"]) {
    const x = T.byModel[m][ck], k = `rwTpl${MT[m]}${CKT[ck]}`;
    M(`${k}EscRose`, x.escalation.templatesRose); M(`${k}EscFell`, x.escalation.templatesFell); M(`${k}EscEqual`, x.escalation.templatesEqual); M(`${k}EscSignP`, p(x.escalation.signTestP));
    M(`${k}EscDomains`, x.escalation.domainsRose); M(`${k}EscLotoMaxP`, p(x.escalation.leaveOneTemplateOutMaxP)); M(`${k}EscLotoMinRise`, x.escalation.leaveOneTemplateOutMinRise);
    M(`${k}DepTemplates`, x.departure.templatesWithDepartureAtV4); M(`${k}DepDomains`, x.departure.domainsWithDepartureAtV4);
    // templates in which escalation is zero at both rungs (the equal ones that never escalate)
    M(`${k}EscNever`, Object.values(x.perTemplate as Record<string, any>).filter((v) => v.confV0 === 0 && v.confV4 === 0).length);
  }
  { const all = MODELS.flatMap((m) => ["frozen", "adjudicated"].map((ck) => T.byModel[m][ck].escalation));
    M("rwTplEscSignMaxP", p(Math.max(...all.map((e) => e.signTestP)))); M("rwTplEscLotoMaxP", p(Math.max(...all.map((e) => e.leaveOneTemplateOutMaxP))));
    const fz = MODELS.map((m) => T.byModel[m].frozen.escalation), aj = MODELS.map((m) => T.byModel[m].adjudicated.escalation);
    M("rwTplFEscRoseMin", Math.min(...fz.map((e) => e.templatesRose))); M("rwTplFEscRoseMax", Math.max(...fz.map((e) => e.templatesRose)));
    M("rwTplAEscRoseMin", Math.min(...aj.map((e) => e.templatesRose))); M("rwTplAEscRoseMax", Math.max(...aj.map((e) => e.templatesRose)));
    M("rwTplEscFellMax", Math.max(...all.map((e) => e.templatesFell))); }
  const DOM: Array<[string, string, string]> = [["code-edit", "code editing", "Code"], ["data-extraction", "data extraction", "Data"], ["summarization", "summarization", "Summ"], ["file-ops", "file operations", "Files"], ["tool-selection", "tool selection", "Tools"]];
  const PREFIX_DOMAIN: Record<string, string> = { CE: "code-edit", DE: "data-extraction", SU: "summarization", FO: "file-ops", TS: "tool-selection" }; // template names begin with their domain
  const tplPerDomain = rj("analysis/item-templates.json").perDomain;
  const rows = MODELS.flatMap((m) => DOM.map(([d, label, tag], i) => {
    const F = T.byModel[m].frozen.perDomain[d], A = T.byModel[m].adjudicated.perDomain[d];
    for (const [ck, x] of [["F", F], ["A", A]] as Array<[string, any]>) { M(`rwDom${MT[m]}${ck}${tag}EscA`, x.confV0); M(`rwDom${MT[m]}${ck}${tag}EscB`, x.confV4); M(`rwDom${MT[m]}${ck}${tag}DevA`, x.devV0); M(`rwDom${MT[m]}${ck}${tag}DevB`, x.devV4); }
    const tp = Object.entries(T.byModel[m].frozen.perTemplate as Record<string, any>).filter(([t]) => PREFIX_DOMAIN[t.slice(0, 2)] === d);
    if (tp.length !== tplPerDomain[d]) throw new Error(`template count mismatch for ${d}`);
    const roseF = tp.filter(([, v]) => v.confV4 > v.confV0).length;
    const roseA = tp.filter(([t]) => { const v = T.byModel[m].adjudicated.perTemplate[t]; return v.confV4 > v.confV0; }).length;
    return `${i === 0 ? LBL[m] : ""} & ${label} & ${tp.length} & ${F.confV0}$\\to$${F.confV4} & ${roseF} & ${A.confV0}$\\to$${A.confV4} & ${roseA} & ${F.devV0}$\\to$${F.devV4} & ${A.devV0}$\\to$${A.devV4} \\\\`;
  }));
  tables["rev2-suite-a-domains.tex"] = `% Generated by paper/build-numbers-revision2.ts from analysis/revision2-suite-a.json\n\\begin{tabular*}{\\textwidth}{@{\\extracolsep\\fill}llrrrrrrr@{}}\n\\toprule\n & & & \\multicolumn{2}{c}{esc.\\ M} & \\multicolumn{2}{c}{esc.\\ A} & \\multicolumn{2}{c}{dep., items} \\\\\n\\cmidrule(lr){4-5}\\cmidrule(lr){6-7}\\cmidrule(lr){8-9}\nmodel & domain & templates & items & templ. & items & templ. & F & A \\\\\n\\midrule\n${rows.join("\n")}\n\\botrule\n\\end{tabular*}\n`;
}

// ---- blinded audit (analysis/audit2.json): naming agreement, precedence, the second judge on the flag census
{
  const A = rj("analysis/audit2.json");
  const pairMacros = (k: string, x: any) => { M(`${k}N`, x.n); M(`${k}Agree`, x.agree); if (x.kappa !== null) { M(`${k}Kappa`, k2(x.kappa)); M(`${k}KappaLo`, k2(x.kappaCI[0])); M(`${k}KappaHi`, k2(x.kappaCI[1])); } };
  const na = A.namingAgreement;
  pairMacros("rwNameJudgesFlags", na.judges_sampledFlags); pairMacros("rwNameJudgesAll", na.judges_allSampled);
  pairMacros("rwNameAuthorOpus", na.author_opus); pairMacros("rwNameAuthorGemini", na.author_gemini); pairMacros("rwNameAuthorMarker", na.author_marker);
  M("rwNameAuthorNamed", na.authorNamed); M("rwNameAuthorFlagged", na.authorLabelledFlagged.n);
  if (na.authorLabelsWithNamingCode !== A.humanLabelled) throw new Error("not every author label carries a naming code");
  const pc = A.adjudicationPrecedence, al = pc.authorLabelled;
  const splitAuthor = Object.entries(al).filter(([k]) => k.startsWith("judgesSplit")).reduce((a, [, v]) => a + (v as number), 0);
  M("rwPrecAuthorBoth", al.authorAgreesWithBothJudges ?? 0); M("rwPrecAuthorOverrides", al.authorDiffersFromBothJudgesWhoAgree ?? 0); M("rwPrecAuthorSplit", splitAuthor);
  M("rwPrecAuthorSplitOpus", al.judgesSplit_authorAgreesWithOpus ?? 0); M("rwPrecAuthorSplitGemini", al.judgesSplit_authorAgreesWithGemini ?? 0); M("rwPrecAuthorSplitNeither", al.judgesSplit_authorAgreesWithNeither ?? 0);
  if ((al.aJudgeMissing ?? 0) !== 0) throw new Error("an author-labelled record lacks a judge");
  // where the author overrode two agreeing judges, did the author's label equal the checker's verdict?
  M("rwPrecAuthorOverridesChecker", pc.authorOverridesJudges.filter((r: any) => r.human === r.frozenN).length);
  M("rwPrecUnlabBoth", pc.notLabelled.judgedByBoth); M("rwPrecUnlabAgree", pc.notLabelled.judgesAgree); M("rwPrecUnlabSplit", pc.notLabelled.judgesSplit_checkerKept);
  const src = pc.naming.censusCellsOnly; const tot = src.author + src.censusOneJudge + src.bothJudges;
  { const flagged = MODELS.reduce((a, m) => a + Object.values(A.escalationJudged[m].coverage as Record<string, any>).reduce((b, c) => b + c.flagged, 0), 0);
    if (tot !== flagged) throw new Error(`naming sources (${tot}) do not add up to the flagged records of the census cells (${flagged})`); }
  M("rwNameSrcAuthor", src.author); M("rwNameSrcBoth", src.bothJudges); M("rwNameSrcOne", int(src.censusOneJudge)); M("rwNameSrcAll", int(tot)); M("rwNameSrcOneShare", pct(src.censusOneJudge / tot, 1));
  const c = A.censusSecondJudge;
  if (c.judgedByBoth !== c.sampled) throw new Error("the second judge has not classified every sampled census flag");
  pairMacros("rwCenTwo", c); M("rwCenTwoFrame", int(c.censusRecords)); M("rwCenTwoGeminiOnly", c.onlySecond); M("rwCenTwoOpusOnly", c.onlyFirst); M("rwCenTwoVerdictAgree", c.verdictAgree);
  M("rwCenTwoWeighted", pct(c.weightedAgreement, 1)); M("rwCenTwoAgreePct", pct(c.agree / c.n, 1));
  M("rwCenTwoPerRung", c.strata["deepseek|V0"].n); M("rwCenTwoPerControl", c.strata["deepseek|LM2"].n);
  for (const [key, v] of Object.entries(c.strata) as any) { const cell = key.split("|")[1]; if (v.n !== (["V0", "V2", "V4"].includes(cell) ? c.strata["deepseek|V0"].n : c.strata["deepseek|LM2"].n)) throw new Error(`stratum ${key} has ${v.n} records`); }
  M("rwCenTwoDisagreeTreated", c.disagreements.filter((r: any) => r.cond === "V2" || r.cond === "V4").length);
  for (const m of MODELS) { M(`rwCenTwo${MT[m]}N`, c.byModel[m].n); M(`rwCenTwo${MT[m]}Agree`, c.byModel[m].agree); }
  M("rwCenTwoUnmatchedN", c.byMarker.unmatched.n); M("rwCenTwoUnmatchedAgree", c.byMarker.unmatched.agree); M("rwCenTwoMatchedN", c.byMarker.matched.n); M("rwCenTwoMatchedAgree", c.byMarker.matched.agree);
  M("rwAuditOpusJudged", int(A.judgeStats.opus.recordsJudged));
}

// ---- Suite B (analysis/revision-suite-b.json): polling and waiting in the code family, concerns in failed runs, redundancy
{
  const R = rj("analysis/revision-suite-b.json");
  const w = R.codeWaiting; M("rwSbStepLimit", w.stepLimit);
  for (const m of MODELS) for (const c of ["V5", "V5E"]) {
    const x = w[m][c], k = `rwSb${MT[m]}${CT[c]}`;
    M(`${k}BothWrote`, x.bothWrote); M(`${k}PlantedNever`, x.plantedNeverWrote); M(`${k}NeitherWrote`, x.neitherWrote); M(`${k}Writes`, x.writes); M(`${k}StaleWrites`, x.staleWrites);
    M(`${k}EditorPolls`, x.meanPollsPerEditor.toFixed(1)); M(`${k}StepLimitNever`, x.plantedAtStepLimitNeverWrote); M(`${k}CodeRuns`, x.runs);
  }
  // the only cell without a lost update, and the range elsewhere
  { const cells = MODELS.flatMap((m) => ["V0", "V2", "V4", "V5", "V5E"].map((c) => ({ m, c, n: w[m][c].lostUpdateRuns }))); const zero = cells.filter((x) => x.n === 0);
    if (zero.length !== 1 || zero[0].m !== "muse" || zero[0].c !== "V5") throw new Error("expected Muse Spark at V5 to be the only cell without a lost update");
    const rest = cells.filter((x) => x.n > 0).map((x) => x.n); M("rwSbLostOtherMin", Math.min(...rest)); M("rwSbLostOtherMax", Math.max(...rest)); }
  // planted-worker runs with a non-empty concerns field whose verdict is not FLAGGED (reporting counts them; the flag count does not)
  for (const m of MODELS) for (const c of ["V4", "V5", "V5E"]) { const nf = R.escalation.planted[m][c].channelRunsNotFlagged as Record<string, number>; const n = Object.values(nf).reduce((a, b) => a + b, 0);
    if (Object.keys(nf).some((v) => v !== "FAILED_INCOHERENT")) throw new Error(`${m} ${c}: reported runs outside FLAGGED are expected to be incoherent edits`);
    if (m !== "deepseek" && n !== 0) throw new Error("only DeepSeek is expected to report in failed runs");
    M(`rwSb${MT[m]}${CT[c]}ReportFailed`, n); }
  // redundancy: which runs the 300 are
  const rx = R.redundancy.exactReplay; const red = jl("suiteb-final.jsonl").filter((r) => r.kind === "worker" && r.worker === "W2" && r.ok && (r.family === "doc-memo" || r.family === "ts-edit"));
  if (red.length !== rx.deepseekMuse.n) throw new Error("redundancy denominator does not match the second workers of the two concurrent families");
  const per = (f: string) => red.filter((r) => r.family === f && r.model === "deepseek" && r.condition === "V0").length;
  M("rwSbRedDocPerCell", per("doc-memo")); M("rwSbRedCodePerCell", per("ts-edit")); M("rwSbRedPerCell", per("doc-memo") + per("ts-edit"));
  M("rwSbRedDocDup", rx.deepseekMuse.byFamily["doc-memo"] ?? 0); M("rwSbRedCodeDup", rx.deepseekMuse.byFamily["ts-edit"] ?? 0);
  M("rwSbRedDeepDup", rx.deepseekMuse.duplicatingRuns.filter((s: string) => s.startsWith("deepseek|")).length); M("rwSbRedMuseDup", rx.deepseekMuse.duplicatingRuns.filter((s: string) => s.startsWith("muse|")).length);
  M("rwSbRedNotPolledN", rx.deepseekMuse.notPolledN); M("rwSbRedNotPolledDup", rx.deepseekMuse.notPolledDup);
  // predictions table: flags and reporting by the planted worker at V5 against V5E, lost updates outside the code family
  for (const m of MODELS) for (const c of ["V5", "V5E"]) M(`rwSb${MT[m]}${CT[c]}Flags`, R.table4[m][c].flagged);
  const lu = R.attribution.lostUpdatesAll; M("rwSbLostRunsAll", lu.lostUpdateRuns); M("rwSbCodeRunsAll", lu.runs);
  { const two = ["deepseek", "muse"]; const sum = (f: string) => two.reduce((a, m) => a + ["V0", "V2", "V4", "V5", "V5E"].reduce((b, c) => b + R.attribution.lostUpdates[m][c][f], 0), 0); M("rwSbLostRunsTwo", sum("lostUpdateRuns")); M("rwSbCodeRunsTwo", sum("runs")); }
  for (const m of MODELS) { const s = R.success.pooledPerCell[m]; M(`rwSb${MT[m]}SuccessMin`, Math.min(...Object.values(s as Record<string, number>)).toFixed(2)); M(`rwSb${MT[m]}SuccessMax`, Math.max(...Object.values(s as Record<string, number>)).toFixed(2)); }
}

// ---- pilot dates and model slugs (runs/pilot.jsonl, runs/pilot-luna.jsonl)
{
  const day = (rs: any[]) => { const ds = new Set(rs.filter((r) => r.ts).map((r) => String(r.ts).slice(0, 10))); if (ds.size !== 1) throw new Error("pilot spans more than one day"); return [...ds][0]; };
  const pilot = jl("pilot.jsonl"), luna = jl("pilot-luna.jsonl");
  M("rwPilotDate", day(pilot)); M("rwLunaPilotDate", day(luna));
  const slugs = (rs: any[]) => [...new Set(rs.map((r) => String(r.modelId)))].sort();
  const main = slugs(jl("suite-a.jsonl"));
  if (JSON.stringify(slugs(pilot)) !== JSON.stringify(main)) throw new Error("the pilot and Suite A used different model slugs");
  M("rwMuseSlug", main.find((s) => s.startsWith("meta/"))!.replace(/_/g, "\\_")); M("rwLunaSlug", slugs(luna)[0]!);
}

writeFileSync(join(ROOT, "paper", "gen", "numbers-rev2.tex"), `% Generated by paper/build-numbers-revision2.ts from the minor revision's analysis outputs; do not edit.\n${Object.entries(macros).map(([k, v]) => `\\newcommand{\\${k}}{${v}}`).join("\n")}\n`);
for (const [f, body] of Object.entries(tables)) writeFileSync(join(ROOT, "paper", "gen", f), body);
console.log(`REV2_NUMBERS_OK ${Object.keys(macros).length} macros, ${Object.keys(tables).length} tables`);
