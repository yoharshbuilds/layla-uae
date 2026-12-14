<div align="center">

# Recall

### Know when to call a buyer back.

Recall remembers why a buyer walked away and flags them again when a price, payment plan or unit changes.<br>
An independent concept built on top of [Ringg AI](https://www.ringg.ai/), shown with Dubai real estate developers.

[![Live demo](https://img.shields.io/badge/Live_demo-recall--concept-FF6A13?style=for-the-badge&logo=cloudflare&logoColor=white)](https://recall-concept.civil-thesis.workers.dev)
[![Tests](https://img.shields.io/badge/tests-35_passing-1F883D?style=for-the-badge)](#run-it-locally)
[![Node](https://img.shields.io/badge/Node-24+-111111?style=for-the-badge&logo=nodedotjs&logoColor=white)](#run-it-locally)

<br>

<img src="docs/recall-hero.jpg" alt="Recall landing page: a buyer's call transcript beside the unit that now matches their condition" width="100%">

</div>

<br>

> **A note for Siddharth**
>
> Hi Siddharth, I'm Harsh. I built Recall as an independent concept on top of Ringg. It remembers why a buyer walked away ("10% down, not 20%") and flags them again when a price, payment plan or unit changes. I used Dubai developers as the example, but the same idea fits any industry Ringg serves.
>
> **Live demo:** https://recall-concept.civil-thesis.workers.dev · **Code:** https://github.com/yoharshbuilds/layla-uae

---

## The problem

Buyers often tell the agent exactly what would make them say yes:

> *"I can do 10% upfront on a two-bed with a sea view. Twenty is too much."*

Then the conversation ends, the lead is marked cold, and that sentence is lost. Months later the developer launches a 10% payment plan, and nobody calls Ahmed.

**Every lost deal comes with a condition attached. Recall keeps the condition and watches for the moment it's met.**

## How it works

```mermaid
flowchart LR
    A["Buyer conversations<br/><sub>calls · WhatsApp · chat</sub>"] --> B["Objection + condition<br/><sub>'10% down, sea view, 2 BR'</sub>"]
    B --> C[("Buyer memory")]
    D["Business change<br/><sub>payment plan · price · unit back on sale</sub>"] --> E{"Match engine"}
    C --> E
    E --> F["Buyers who now fit<br/><sub>consented, not already served</sub>"]
    F --> G["Draft outreach<br/><sub>in the buyer's own terms</sub>"]
    G --> H["Developer approves"]
    H --> I["Agent reaches out"]

    classDef accent fill:#FF6A13,stroke:#FF6A13,color:#fff
    classDef soft fill:#FFF3EB,stroke:#FFB98A,color:#111
    class E accent
    class C,F soft
```

One question drives all three parts of the product: **which buyers have a reason to reconsider now?**

| | What it does | In the demo |
|---|---|---|
| **1 · Buyer memory** | Keeps the buyer's own words and the condition behind every "no" | 12 sample buyers, each with a verified quote |
| **2 · Demand intelligence** | Shows what's holding buyers back and lets you test a commercial change before making it | Down payment, price cut |
| **3 · Inventory recovery** | When a reserved unit comes back, finds buyers who wanted exactly that unit | Units 3204 and 2701 |

## A walkthrough

```mermaid
sequenceDiagram
    autonumber
    participant B as Buyer (Ahmed)
    participant A as Ringg agent
    participant R as Recall
    participant D as Developer

    B->>A: "I can do 10% upfront. Twenty is too much."
    A->>R: Store objection: down payment, max 10%, 2 BR, sea view
    Note over R: Three months pass
    D->>R: Test a change: down payment 20% → 10%
    R->>R: Match every buyer with consent
    R-->>D: 3 buyers now fit (Ahmed, Sara, Leila)
    D->>R: Review and approve Ahmed's draft
    R->>A: Send approved message
    A->>B: "Unit 1802 now needs 10% down. Want the floor plan?"
```

<img src="docs/recall-workspace.jpg" alt="Recall workspace: objections by reason on the left, a down payment slider and three matching buyers on the right" width="100%">

## What the sample data shows

Every number below comes from running the real match engine ([`recall/engine.js`](recall/engine.js)) on the sample project, Marina Cove: 12 fictional buyers and 4 units.

**Why the buyers walked away**

```mermaid
%%{init: {'theme':'base','themeVariables':{'pie1':'#FF6A13','pie2':'#F58A45','pie3':'#3A3A3A','pieOpacity':'1','pieStrokeColor':'#FFFFFF','pieStrokeWidth':'2px','pieOuterStrokeWidth':'0px','pieSectionTextColor':'#FFFFFF','pieTitleTextSize':'18px'}}}%%
pie showData
    title Primary objection (12 buyers)
    "Down payment" : 5
    "Asking price" : 4
    "Unit unavailable" : 3
```

**How many buyers a change brings back**

```mermaid
%%{init: {'themeVariables':{'xyChart':{'plotColorPalette':'#FF6A13'}}}}%%
xychart-beta
    title "Buyers matched as the down payment drops"
    x-axis "Down payment" ["20% (today)", "15%", "10%", "5%"]
    y-axis "Buyers matched" 0 --> 5
    bar [0, 1, 3, 4]
```

```mermaid
%%{init: {'themeVariables':{'xyChart':{'plotColorPalette':'#FF6A13'}}}}%%
xychart-beta
    title "Buyers matched by price cut"
    x-axis "Price cut" ["0%", "5%", "10%", "15%"]
    y-axis "Buyers matched" 0 --> 5
    bar [0, 0, 2, 3]
```

| Unit back on sale | Buyers who wanted it |
|---|---:|
| 3204 · 2 BR · Palm view · AED 2.5M | 2 |
| 2701 · 3 BR · Sea view · AED 3.0M | 1 |

The developer sees the trade-off before committing: going from 10% to 5% down adds only one more buyer.

### Matching rules

A buyer counts as a match only when **all** of these are true:

- They gave consent to be contacted. One sample buyer didn't, and is always excluded.
- Their stated objection is the thing that changed.
- The unit has the exact bedroom count, and the same view (or the buyer said "any").
- The new price is within their budget and the new down payment is within their limit.
- No unit already on sale fits them. Recall counts buyers the change brings back, not buyers who could already buy.

Each buyer is counted once. The tool compares how many buyers fit under each option. It doesn't predict conversions.

<div align="center">
<img src="docs/recall-mobile.jpg" alt="Recall on a phone" width="300">
</div>

## Beyond real estate

The building block is the same everywhere: **a stated condition, plus an event that meets it.**

| Industry | The buyer said | Recall triggers when |
|---|---|---|
| Real estate | "Twenty percent down is too much" | A 10% payment plan launches |
| Automotive | "I want it in white" | The white model is back in stock |
| Education | "I'll join the next intake" | The intake opens |
| Travel | "Too expensive for December" | The fare drops |
| E-commerce | "Out of my size" | The size is restocked |
| B2B SaaS | "We need SSO first" | SSO ships |

Ringg already handles the conversations. Recall gives every conversation that didn't convert a second chance.

## Layla: the agent behind it

The repo also includes **Layla**, a working English and Arabic sales agent for UAE developers. She keeps one buyer's enquiry, brochure requests and viewing preferences together across phone, web chat and WhatsApp.

```mermaid
flowchart TB
    subgraph Browser
        R["Recall<br/><sub>static · runs anywhere</sub>"]
        L["Layla practice studio<br/><sub>voice · chat · WhatsApp inbox</sub>"]
    end
    subgraph Server["server.mjs (Node 24)"]
        BR[("brain.mjs<br/><sub>SQLite buyer memory · bookings</sub>")]
        PV["providers.mjs<br/><sub>reply + speech</sub>"]
        WA["whatsapp.mjs<br/><sub>approved templates</sub>"]
    end
    L --> BR
    L --> PV
    BR --> WA
    PV -.-> S["Sarvam / Gemini"]
    BR -.-> RG["Ringg voice + web agent"]
    WA -.-> M["WhatsApp Cloud API"]

    classDef ext fill:#F5F5F5,stroke:#BDBDBD,color:#555,stroke-dasharray: 4 3
    class S,RG,M ext
```

Dashed boxes are live services. They need your own API keys (see [`.env.example`](.env.example) and [RINGG.md](RINGG.md)). Without keys, everything runs in practice mode with sample projects.

**Latency rules built into Layla**

| Step | Budget |
|---|---|
| Voice reply rewrite | 1.1 s, then fall back to the scripted reply |
| Text reply rewrite | 2.5 s |
| Speech generation | 2.2 s, then fall back to browser speech |
| Interruption | A newer turn cancels any reply still in flight |

`npm run benchmark` measures the local guided flow from typed input to the next frame on screen. It doesn't include model, speech, carrier or WhatsApp delivery time. Measure those live.

## Run it locally

```bash
npm ci
npm start                 # http://127.0.0.1:8787/recall/  ·  /dubai/ for Layla
npm test                  # 35 tests, needs Chrome installed
npm run benchmark         # local latency checks
scripts/deploy-cloudflare.sh   # redeploy the static Recall page
```

Recall also accepts your own data. Click **Data** to download the sample format, then load one project's JSON with buyers (quote, constraints, consent, primary reason) and units (price, down payment, availability). Everything stays in the browser tab.

## What's real and what's next

| | Status |
|---|---|
| Recall matching, scenarios, drafts, shortlist, import and export | ✅ Working |
| Layla practice flow in English and Arabic across voice, chat and WhatsApp | ✅ Working |
| Shared buyer memory, booking guard, consent and suppression | ✅ Working and tested |
| Ringg, Sarvam, Gemini and WhatsApp adapters | 🟡 Built, tested with fixtures, need live keys |
| Automatic objection extraction from Ringg transcripts | 🔲 Next |
| Live inventory and pricing sync from the developer | 🔲 Next |
| CRM and calendar integration | 🔲 Next |

## Repository map

| Path | What's inside |
|---|---|
| [`recall/`](recall) | Recall landing page, match engine and sample data |
| [`dubai/`](dubai) | Layla practice studio |
| [`server.mjs`](server.mjs) | Local server and API for Layla |
| [`brain.mjs`](brain.mjs) | Shared buyer memory, bookings and consent (SQLite) |
| [`providers.mjs`](providers.mjs) · [`whatsapp.mjs`](whatsapp.mjs) | Model, speech and messaging adapters |
| [`LAYLA.md`](LAYLA.md) | Layla's sales instructions in English and Arabic |
| [`RINGG.md`](RINGG.md) | Live setup: credentials, tools, WhatsApp templates |
| [`scripts/deploy-cloudflare.sh`](scripts/deploy-cloudflare.sh) | One-command Cloudflare deploy |

---

<sub>**Independent concept. Not made by, affiliated with or endorsed by Ringg AI.** Ringg's logo, trust badges and company details are deliberately not included. All buyers, projects and prices are fictional. The UI takes inspiration from the [Ringg AI homepage](https://www.ringg.ai/), and the channel icons come from Ringg's public assets. Photography from Unsplash: [Dubai skyline](https://images.unsplash.com/photo-1512453979798-5ea266f8880c), [Jumeirah coast](https://images.unsplash.com/photo-1518684079-3c830dcef090), [interior](https://images.unsplash.com/photo-1600607687920-4e2a09cf159d).</sub>
