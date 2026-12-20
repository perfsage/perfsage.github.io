---
title: "PerfSage Reveal 2.0: Analyse a 20 GB Load Test in 22 Seconds (JMeter, k6, Locust & Gatling)"
description: "Reveal 2.0 is a ground-up Rust rewrite: stream a 153-million-sample JMeter file in 22 s, build all 29 charts in under 100 ms, read k6, Locust and Gatling results too, and gate CI on p99. Open source."
pubDate: 2026-12-20
draft: false
heroImage: "/images/blog/introducing-perfsage-reveal-2/og.svg"
tags: ["Reveal", "JMeter", "k6", "Locust", "Gatling", "p99", "load testing", "Rust", "Field Notes", "open source", "product launch"]
author: "Aashish Bajpai"
---

<div class="callout callout-info">
<strong>Field Notes #10 · TL;DR</strong> — <a href="https://github.com/perfsage/reveal" target="_blank" rel="noopener noreferrer">PerfSage Reveal 2.0</a> is a ground-up rewrite in Rust. A synthetic <strong>20 GB JMeter file (153 million samples) is analysed in 22 seconds</strong> at <strong>867 MB peak memory</strong>, and all <strong>29 charts</strong> are built from the summary in <strong>under 100 ms</strong>. It now reads <strong>JMeter, k6, Locust and Gatling</strong>, compares runs, and fails your pipeline on <span class="hl-orange">p99</span> with <code>--fail-on-breach</code>. Open source. MIT. One Docker command.
</div>

---

## The file that's too big to open

It's the night before a release. The soak test finished at 3 a.m. and left you a results file the size of a small database.

You have three options, and you've used all of them before:

| What you tried | What happened |
|----------------|---------------|
| 📂 Open it in a spreadsheet or notebook | ❌ The tool gives up before the file does |
| 📊 Generate the standard HTML dashboard | ❌ Slow, memory-hungry, and it still leads with averages |
| ✂️ Cut it down to "the interesting part" | ❌ Now you're arguing about which part was interesting |

And the question hasn't changed:

> *"So what do we do?"*

Reveal 1.x answered that question well for files up to about 2 GB. Real soak tests, multi-hour endurance runs and multi-injector tests do not stay under 2 GB. And half the teams I talk to are not on a single tool anymore: JMeter for the legacy suite, k6 for the new services, Locust for the data team.

So 2.0 does two things: **it removes the size ceiling, and it removes the tool ceiling.**

---

## What 2.0 changes

| | Reveal 1.x | Reveal 2.0 |
|---|-----------|-----------|
| **Largest file** | ~2 GB upload cap | **20 GB and beyond**, streamed; default limit 64 GiB |
| **Tools** | JMeter JTL | **JMeter, k6, Locust, Gatling**, plus any CSV via column mapping |
| **Charts** | Rendered from raw rows | Built from a small in-memory summary, **29 charts in < 100 ms** |
| **Moving parts** | FastAPI + Redis + worker | **One process.** One static binary or one Docker image |
| **CI** | UI only | `reveal analyze --fail-on-breach --junit` |
| **Compare** | Manual | Baseline vs candidate, per label, with noise thresholds |

<div class="callout callout-success">
<strong>Same promise, bigger inputs.</strong> Reveal still ends in a verdict led by p90 / p99 and error rate, with symptom → chart → KPI triage. It just doesn't ask you to downsize the evidence first.
</div>

---

## The numbers (and how I measured them)

<figure class="post-figure">
  <img
    src="/images/blog/introducing-perfsage-reveal-2/02-verdict.png"
    alt="Reveal 2.0 report page: FAIL verdict, p99 3.77 s against a 3 s objective, error rate 1.17%, KPI cards and a time-range brush"
    loading="lazy"
  />
  <figcaption>Verdict first: p99 3.77 s breaches the 3 s objective even though the median is a calm 200 ms. (Synthetic 400,000-sample JMeter run.)</figcaption>
</figure>

| Measurement | Result |
|-------------|--------|
| File | 20 GB JMeter CSV, **153,204,109 samples** |
| Ingest + analyse | **22.5 s**, ingest speed 700 to 910 MB/s |
| Peak memory | **867 MB** |
| Build all 29 charts | **94.5 ms** in total |
| Payload per chart in the browser | under 400 KB |

Measured on an Apple M1 (8 cores, 16 GB). Reproduce it yourself:

```bash
scripts/bench.sh 20GB          # generates the file, ingests it, builds every chart, deletes it
```

<div class="callout callout-warning">
<strong>Read this before you quote me.</strong> The benchmark file is synthetic, produced by <code>reveal gen</code>. Real files with long URLs, big <code>responseMessage</code> fields or XML output will ingest at different speeds. Percentiles are exact per label and within 0.5 % for the time-series buckets. Run <code>bench.sh</code> on your hardware, not mine.
</div>

### Why it's fast

No trick, just a different shape:

1. **One streaming pass.** The file is read once, in parallel across all cores, and folded into small mergeable statistics (exact per-label histograms, compact time-bucket sketches, a 50,000-row scatter sample).
2. **The summary is the product.** Every chart is built from those statistics, never from the raw rows. That is why chart time barely moves between a 50 MB file and a 20 GB one.
3. **Charts take what they need.** Each chart declares whether it needs requests, bytes, threads or components. If your source can't provide them (aggregated Locust data has no per-request scatter), Reveal says so instead of drawing an empty box.

---

## Symptom → chart → KPI, now with a time brush

The triage table from the [Reveal Playbook](/blog/perfsage-reveal-analysis-playbook-which-chart-when/) is unchanged. What's new is how fast you can follow it.

| Symptom | Open first | KPI to decide |
|---------|------------|---------------|
| Users say it's slow, average looks OK | Percentile bands / response-time scatter | **p99 ÷ median** (tail ratio) |
| Need a release yes / no | SLO gauges + Apdex | SLO verdict, error % |
| Error rate > 0 | Error sunburst | Errors by label + status |
| Flaky / inconsistent | IQR outlier scatter | CV, outliers beyond IQR |
| Capacity headroom? | RT vs throughput | req/s at the knee, p90 at plateau |

Drag the **global time brush** over the part of the run that hurts, pick the labels you care about, and every chart reloads for that selection. The selection lives in the URL, so a link to a zoomed view is a link to the evidence.

<figure class="post-figure">
  <img
    src="/images/blog/introducing-perfsage-reveal-2/03-p99-zoom.png"
    alt="Percentile bands chart zoomed to the degradation window, filtered to two labels, with the p99 line spiking far above p50"
    loading="lazy"
  />
  <figcaption>Zoomed to the degradation window and filtered to checkout and cart: p99 runs away from p50 long before the median moves much.</figcaption>
</figure>

In that run the overall tail ratio is **3,767 ms ÷ 200 ms ≈ 19×**. An average-only gate would have shipped it.

<figure class="post-figure">
  <img
    src="/images/blog/introducing-perfsage-reveal-2/05-small-multiples.png"
    alt="Per-endpoint latency small multiples showing every endpoint climbing at the same moment"
    loading="lazy"
  />
  <figcaption>Small multiples per endpoint: they all bend at the same moment, which points at a shared resource and not at one slow query.</figcaption>
</figure>

---

## One report for JMeter, k6, Locust and Gatling

| Tool | What you feed Reveal |
|------|----------------------|
| **JMeter** | CSV or XML JTL, any column order |
| **k6** | `--out json` or `--out csv` |
| **Locust** | per-request log via [`reveal_locust.py`](https://github.com/perfsage/reveal/blob/main/integrations/locust/reveal_locust.py), or the `--csv` stats history |
| **Gatling** | `simulation.log` |
| **Anything else** | any CSV, mapped in the upload form |

`.gz` and `.zst` files are decoded while streaming, so you don't need to unpack a 20 GB archive first. Format is auto-detected; you can also force it.

Same verdict, same 29 charts, same SLO editor, whichever tool produced the numbers. That matters when the platform team asks why the k6 and JMeter results "look different": they are now read by the same code with the same percentile definition.

---

## Use it as a CI gate

[SLO Reporter](/blog/public-api-bakeoff-with-perfsage-slo-reporter/) bakes the verdict into a JMeter run as a Backend Listener. Reveal's CLI gates the **results file** instead, which is what you want for k6, Locust, Gatling and nightly soak runs:

```bash
reveal analyze results.jtl \
  --p90-ms 800 --p99-ms 2500 --error-rate-pct 1 \
  --fail-on-breach --junit slo.xml
```

- Exit status **2** means an objective was breached; **1** means a real error (unreadable file, bad input).
- `--junit` writes one test case for the whole run and one per label, so your CI shows **which transaction** broke the SLO.
- `--json` prints the full analysis for dashboards or a Slack bot.
- Gate on **p99 and error rate**, not on the average. If you only remember one thing from this series, remember that.

---

## Compare two runs

<figure class="post-figure">
  <img
    src="/images/blog/introducing-perfsage-reveal-2/04-compare.png"
    alt="Compare runs page: baseline versus candidate with p50, p90, p95, p99, mean, error rate and throughput deltas"
    loading="lazy"
  />
  <figcaption>Baseline against candidate. Latency changes under 10 % or 5 ms, and error-rate changes under 0.5 points, are treated as noise. (Synthetic data: a 300 req/s run against a 500 req/s run.)</figcaption>
</figure>

Pick two reports and Reveal lists what regressed or improved, overall and per label. The noise thresholds are deliberate: a ±1 % wobble should not wake anyone up.

---

## Smaller things that add up

- **Resumable chunked uploads** with live progress and cancel. A flaky VPN no longer costs you a 12 GB upload.
- **Light and dark themes**, report search and sorting, an SLO editor on every report.
- **Rejected-rows panel**: see exactly which lines could not be parsed and why, instead of a silent drop.
- **Self-contained HTML export** that works offline, and **PDF export** with vector charts.
- **`reveal serve` as a single binary** for Linux and macOS (x86_64 and arm64), or one multi-arch Docker image. No Redis, no worker, no supervisord.

---

## Upgrading from 1.x

```bash
reveal migrate --data-dir ./data     # converts existing reports in place, once
```

Reports keep their names, SLO overrides and AI insights. Three numbers are computed differently in 2.0, on purpose:

| Number | 1.x | 2.0 |
|--------|-----|-----|
| **Apdex** | Fixed 0.5 s | Uses the **T you configured** |
| **Headline error rate** | Mean of per-label rates | **True overall rate** (failed ÷ all requests); the old figure is still in the JSON as `error_rate_label_mean_pct` |
| **Bytes chart** | Bytes | **Bytes per second**, labelled as such |

If a 2.0 error rate looks higher than the 1.x one on a skewed workload, that's the averaging fix, not a regression. The [CHANGELOG](https://github.com/perfsage/reveal/blob/main/CHANGELOG.md) has the full list.

---

## Try it

```bash
docker pull aashu3201/reveal:latest

docker run -d --name perfsage-reveal -p 8000:8000 \
  -v perfsage-reveal-data:/app/data \
  -e PERFSAGE_SECRET="$(openssl rand -hex 24)" \
  aashu3201/reveal:latest
```

Open [http://localhost:8000](http://localhost:8000), drop a results file, read the verdict. No sample file handy? Generate one:

```bash
reveal gen --rows 400000 -o demo.jtl
```

### Checklist before your next release sign-off

- [ ] Verdict led by **p90 / p99 and error rate**, not the average
- [ ] Tail ratio (p99 ÷ median) checked; anything above ~10× gets a look
- [ ] Zoomed to the degradation window, not the whole run
- [ ] Same objectives applied to every tool's results
- [ ] `--fail-on-breach` in the pipeline, with `--junit` so the failing label is visible

---

## What's next

- Star or watch [github.com/perfsage/reveal](https://github.com/perfsage/reveal) and open an issue with the file format I should read next.
- Background: [Why I built Reveal](/blog/introducing-perfsage-reveal-jmeter-analysis/) · [Field Notes #2 — which chart, when](/blog/perfsage-reveal-analysis-playbook-which-chart-when/) · [Field Notes #9 — JMeter MCP, your LLM runs the test](/blog/introducing-perfsage-jmeter-mcp/)
- Why averages mislead: [Field Notes #1 — The p99 trap](/blog/the-p99-trap-why-your-load-test-passed-production-failed/)

Want a second pair of eyes on a result that won't make sense? [Book a 1:1 session](https://topmate.io/abajpai/).

---

*Field Notes #10 · By Aashish Bajpai*

*Apache JMeter is a trademark of the Apache Software Foundation. PerfSage is an independent project and is not affiliated with or endorsed by the ASF. k6, Locust and Gatling are trademarks of their respective owners.*
