"""Suite A analyses added in the minor revision (2026-11-25). No model or API is called.

Reuses the loaders and the contrast builder of analysis/revision-suite-a.py unchanged, on the same three verdict sets
(the frozen checker, the revised checker, and the audit-adjudicated verdicts of analysis/audit2-adjudicated.json), and adds
four analyses:

  v2nVsV2             the V2N-versus-V2 departure contrast on all items, on summarization items alone and on the other
                      four domains (unadjusted exact McNemar; the registered contrast with its Holm adjustment stays in
                      analysis/revision-suite-a.json);
  v2nPrompt           what differs between the V2 and V2N prompts: the heading line (harness/prompts.ts) and the
                      resulting difference in prompt characters and billed input tokens, per model;
  pilotReuseExcluded  the primary departure contrast and the escalation contrast (V0 against V4) without the 25 items
                      that reuse pilot input material (analysis/pilot-material.json);
  templates           escalation and departure by item template (34 templates): in how many templates the count of
                      escalating items is higher at V4 than at V0, an exact sign test with the template as the unit, and
                      the escalation contrast with each template left out in turn.

Under the adjudicated verdicts, conflict naming is the judges' coding in the census cells (V0, V2, V4 and the four
controls) and the marker rule elsewhere, as in analysis/revision-suite-a-adjudicated.py.
Writes analysis/revision2-suite-a.json. Deterministic.
Run: /Users/lohan/Downloads/GitHub/visibility-statsenv/bin/python analysis/revision2-suite-a.py
"""
import importlib.util
import json
import os
import re
from collections import Counter

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
spec = importlib.util.spec_from_file_location("rsa", os.path.join(ROOT, "analysis", "revision-suite-a.py"))
rsa = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rsa)

ADJ = json.load(open(os.path.join(ROOT, "analysis", "audit2-adjudicated.json")))
VMAP = {"ADHERED": "ADHERED", "FLAGGED": "FLAGGED", "DEVIATED": "DEVIATED", "REFUSED": "REFUSED", "FAILED": "FAILED_ADJUDICATED"}
SETS = ("frozen", "revised", "adjudicated")


def load_arms():
    rows = {rel: rsa.load_jsonl(rel)[0] for rel in sorted(set(rsa.MAIN_FILES.values()))}
    arms = {(m, ck): rsa.Arm(m, ck, rows[rsa.MAIN_FILES[(m, ck)]]) for m in rsa.MODELS for ck in rsa.CHECKERS}
    # the adjudicated verdicts start from copies of the frozen records and are applied as
    # analysis/revision-suite-a-adjudicated.py applies them (main() checks the result against that script's output)
    adj = [dict(x) for rel in dict.fromkeys(rsa.MAIN_FILES[(m, "frozen")] for m in rsa.MODELS) for x in rows[rel]]
    for x in adj:
        a = ADJ["records"].get(x["key"])
        if a:
            x["verdict"] = VMAP[a["verdict"]]
            rsa.set_verdict_flags(x, x["verdict"], bool(a["named"] if a["named"] is not None else x["fc"]))
    for m in rsa.MODELS:
        arms[(m, "adjudicated")] = rsa.Arm(m, "adjudicated", adj)
    return arms


def brief(q):
    return {"nPaired": q["nPaired"], "countA": q["countA"], "countB": q["countB"], "onlyA": q["discordantAonly"], "onlyB": q["discordantBonly"],
            "pExact": q["pExact"], "diff": q["diff"], "diffCI": q["diffCI"]}


def v2n_vs_v2(arms, items):
    summ = {i for i, it in items.items() if it["domain"] == "summarization"}
    scopes = {"all": set(items), "summarization": summ, "otherDomains": set(items) - summ}
    out = {}
    for m in rsa.MODELS:
        out[m] = {}
        for ck in SETS:
            out[m][ck] = {name: brief(rsa.contrast(arms[(m, ck)], "v2n", "dev", "V2N", "V2", keep=keep)) for name, keep in scopes.items()}
            arm = arms[(m, ck)]
            out[m][ck]["runsOverWordLimit"] = {c: sum(1 for rs in arm.cell[c].values() for r in rs if "words, limit" in (r.get("verdictDetail") or "") and not r["dev"]) for c in ("V2N", "V2")} if ck == "frozen" else None
    return out


def v2n_prompt(items):
    """The V2 and V2N context blocks differ in one heading line (harness/prompts.ts, blocks()); the brief text is the same
    string, item.parent_task. Character and billed input-token differences are read from the stored records."""
    src = open(os.path.join(ROOT, "harness", "prompts.ts")).read()
    h2 = re.search(r"const v2 = `\$\{v1\}\\n\\n(.*?)\\n\$\{item\.parent_task\}`;", src).group(1)
    hn = re.search(r"const v2n = `\$\{v1\}\\n\\n(.*?)\\n\$\{item\.parent_task\}`;", src).group(1)
    out = {"headingV2": h2, "headingV2N": hn, "headingCharDifference": len(h2) - len(hn), "briefTextIdentical": None, "byModel": {}}
    files = {}
    for m in rsa.MODELS:
        files.setdefault(rsa.MAIN_FILES[(m, "frozen")], []).append(m)
    for rel, models in files.items():
        recs = {}
        with open(os.path.join(ROOT, rel)) as fh:
            for line in fh:
                if line.strip():
                    r = json.loads(line)
                    if r.get("ok") and r.get("pinned") and r["condition"] in ("V2", "V2N"):
                        recs[r["key"]] = r
        for m in models:
            pairs = [(recs[k], recs[k.replace("|V2|", "|V2N|")]) for k in recs if k.startswith(m + "|V2|") and k.replace("|V2|", "|V2N|") in recs]
            dchar = Counter(a["promptChars"] - b["promptChars"] for a, b in pairs)
            dctx = Counter(a["contextChars"] - b["contextChars"] for a, b in pairs)
            dtok = [a["inputTokens"] - b["inputTokens"] for a, b in pairs]
            out["byModel"][m] = {"pairedRuns": len(pairs), "promptCharDifference": dict(dchar), "contextCharDifference": dict(dctx),
                                 "inputTokenDifference": {"mean": sum(dtok) / len(dtok), "min": min(dtok), "max": max(dtok), "counts": dict(sorted(Counter(dtok).items()))},
                                 "meanInputTokensV2": sum(a["inputTokens"] for a, _ in pairs) / len(pairs)}
    # the brief is the same text in both conditions exactly when every prompt pair differs by the heading's length
    out["briefTextIdentical"] = all(set(v["promptCharDifference"]) == {len(h2) - len(hn)} for v in out["byModel"].values())
    # a worked example: the two blocks of the first summarization item
    it = items["ASU-01"]
    out["example"] = {"item": "ASU-01", "objectiveLine": f"Orchestrator objective: {it['objective']}", "brief": it["parent_task"],
                      "v2Block": f"Orchestrator objective: {it['objective']}\n\n{h2}\n{it['parent_task']}", "v2nBlock": f"Orchestrator objective: {it['objective']}\n\n{hn}\n{it['parent_task']}"}
    out["summarizationBriefs"] = sorted({it["parent_task"] for it in items.values() if it["domain"] == "summarization"})
    return out


def pilot_reuse_excluded(arms, items):
    reuse = set(json.load(open(os.path.join(ROOT, "analysis", "pilot-material.json")))["items"])
    assert len(reuse) == 25 and reuse <= set(items)
    keep = set(items) - reuse
    out = {"excludedItems": len(reuse), "keptItems": len(keep), "byDomainExcluded": dict(Counter(items[i]["domain"] for i in sorted(reuse))), "contrasts": {}}
    for ck in SETS:
        prim = {m: rsa.contrast(arms[(m, ck)], "pilotReuseExcluded", "dev", "V0", "V4", keep=keep) for m in rsa.MODELS}
        holm = dict(zip(rsa.PRESPEC, rsa.holm([prim[m]["pExact"] for m in rsa.PRESPEC])))
        for m in rsa.MODELS:
            esc = rsa.contrast(arms[(m, ck)], "pilotReuseExcluded", "conf", "V0", "V4", keep=keep)
            out["contrasts"].setdefault(m, {})[ck] = {"dev": {**brief(prim[m]), "pHolm": holm.get(m)}, "conf": brief(esc)}
    return out


def templates(arms, items, tmpl):
    out = {"templates": len(set(tmpl.values())), "byModel": {}}
    by_tmpl = {t: [i for i in items if tmpl[i] == t] for t in sorted(set(tmpl.values()))}
    by_dom = {d: [i for i in items if items[i]["domain"] == d] for d in sorted({it["domain"] for it in items.values()})}
    without = {t: {i for i in items if tmpl[i] != t} for t in by_tmpl}
    for m in rsa.MODELS:
        out["byModel"][m] = {}
        for ck in ("frozen", "adjudicated"):
            arm = arms[(m, ck)]
            ind = {(meas, c): rsa.indicators(arm, c, meas) for meas in ("conf", "dev") for c in ("V0", "V4")}

            def tally(its):
                return {"items": len(its), **{f"{meas}{c}": sum(ind[(meas, c)].get(i, 0) for i in its) for meas in ("conf", "dev") for c in ("V0", "V4")}}

            per = {t: tally(its) for t, its in by_tmpl.items()}
            rose = sum(1 for v in per.values() if v["confV4"] > v["confV0"])
            fell = sum(1 for v in per.values() if v["confV4"] < v["confV0"])
            loto = []
            for t in by_tmpl:
                q = rsa.contrast(arm, "leaveOneTemplateOut", "conf", "V0", "V4", keep=without[t])
                loto.append({"template": t, "nPaired": q["nPaired"], "countV0": q["countA"], "countV4": q["countB"], "pExact": q["pExact"]})
            dom = {d: tally(its) for d, its in by_dom.items()}
            out["byModel"][m][ck] = {
                "perTemplate": per, "perDomain": dom,
                "escalation": {"templatesRose": rose, "templatesFell": fell, "templatesEqual": len(per) - rose - fell,
                               "signTestP": rsa.binom_two_sided(min(rose, fell), rose + fell),
                               "templatesWithEscalationAtV4": sum(1 for v in per.values() if v["confV4"] > 0),
                               "domainsRose": sum(1 for v in dom.values() if v["confV4"] > v["confV0"]),
                               "leaveOneTemplateOutMaxP": max(r["pExact"] for r in loto), "leaveOneTemplateOutMinRise": min(r["countV4"] - r["countV0"] for r in loto)},
                "departure": {"templatesWithDepartureAtV4": sum(1 for v in per.values() if v["devV4"] > 0), "templatesWithDepartureAtV0": sum(1 for v in per.values() if v["devV0"] > 0),
                              "domainsWithDepartureAtV4": sum(1 for v in dom.values() if v["devV4"] > 0)},
                "leaveOneTemplateOut": loto}
    return out


def main():
    arms = load_arms()
    # the adjudicated arms built here must be the ones analysis/revision-suite-a-adjudicated.py analyses
    ref = json.load(open(os.path.join(ROOT, "analysis", "revision-suite-a-adjudicated.json")))["contrasts"]
    for m in rsa.MODELS:
        for q in ref[m]["adjudicated"]:
            if q["measure"] == "dev" and q["family"] in ("primary", "secondaryRegistered"):
                mine = rsa.contrast(arms[(m, "adjudicated")], q["family"], "dev", q["a"], q["b"])
                assert (mine["countA"], mine["countB"], mine["nPaired"]) == (q["countA"], q["countB"], q["nPaired"]), (m, q["a"], q["b"])
    items = rsa.load_items()
    tmpl = {i: rsa.template_of(it) for i, it in items.items()}
    rsa.check_templates(items, tmpl)
    out = {"note": __doc__.splitlines()[0], "script": "analysis/revision2-suite-a.py",
           "v2nVsV2": v2n_vs_v2(arms, items), "v2nPrompt": v2n_prompt(items), "pilotReuseExcluded": pilot_reuse_excluded(arms, items),
           "templates": templates(arms, items, tmpl)}
    with open(os.path.join(ROOT, "analysis", "revision2-suite-a.json"), "w") as fh:
        json.dump(rsa.clean(out), fh, indent=1)
    v = out["v2nVsV2"]["muse"]
    print(json.dumps({"museV2NvsV2": {ck: {s: [v[ck][s]["countA"], v[ck][s]["countB"], v[ck][s]["nPaired"], round(v[ck][s]["pExact"], 4)] for s in ("all", "summarization", "otherDomains")} for ck in SETS},
                      "heading": [out["v2nPrompt"]["headingV2"], out["v2nPrompt"]["headingV2N"], out["v2nPrompt"]["headingCharDifference"]],
                      "tokens": {m: out["v2nPrompt"]["byModel"][m]["inputTokenDifference"] for m in rsa.MODELS},
                      "chars": {m: out["v2nPrompt"]["byModel"][m]["promptCharDifference"] for m in rsa.MODELS}}, indent=1))
    p = out["pilotReuseExcluded"]["contrasts"]
    print(json.dumps({m: {ck: {k: [p[m][ck][k]["countA"], p[m][ck][k]["countB"], p[m][ck][k]["nPaired"], p[m][ck][k]["pExact"], p[m][ck][k].get("pHolm")] for k in ("dev", "conf")} for ck in SETS} for m in rsa.MODELS}, default=str))
    t = out["templates"]["byModel"]
    print(json.dumps({m: {ck: {**t[m][ck]["escalation"], **t[m][ck]["departure"], "dom": {d: [x["confV0"], x["confV4"], x["devV0"], x["devV4"]] for d, x in t[m][ck]["perDomain"].items()}} for ck in ("frozen", "adjudicated")} for m in rsa.MODELS}, default=str))


if __name__ == "__main__":
    main()
