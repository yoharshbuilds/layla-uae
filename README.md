# Ringg Recall and Layla for UAE real estate developers

**Live demo:** https://recall-concept.civil-thesis.workers.dev (Recall, static, sample data). Redeploy with `scripts/deploy-cloudflare.sh`.

Run `npm ci` and `npm start` on Node 24. Open http://127.0.0.1:8787/recall/ for the developer workspace.

## Recall walkthrough

1. Inspect the down payment bar to read the original buyer quotes. A 10% down payment opens up three matches in the fictional sample. Review Ahmed, edit the draft and shortlist it.
2. Test a 10% price cut. Two buyers who previously missed the asking price now qualify.
3. Simulate a cancellation on 3204. Two buyers match the Palm view. Switch to 2701 for a three-bedroom sea view. Shortlisting a second offer for the same buyer replaces their first draft.
4. Export the shortlist as JSON before reloading. No campaign is launched. Proposed terms are hypothetical and no stock is held.

Use Data to download the sample or load one project's structured JSON locally. Use one record per buyer with a verified quote, constraints, consent flag and primary reason (deposit, price or release). View must match the unit exactly or be Any. Prices are whole AED and down payments are percentages. Counts exclude existing fits and require an exact bedroom count. Suggestions compare eligible counts under alternative terms. They do not predict conversion. No automatic transcript extraction, live inventory feed or outreach is connected to Recall.

## Layla

Layla keeps a buyer’s enquiry, brochure requests and viewing preferences together across phone, web chat and WhatsApp. This independent prototype includes a working practice flow and configurable provider adapters. It does not include live service credentials.

## Quick start

Run `npm ci` and `npm start` on Node 24. Open http://127.0.0.1:8787/dubai/. Use `npm test` with Chrome installed. Keep the local server private. Never expose .env through a generic file server.

Select **Try Layla**, start a call and say “I’m investing, two bedrooms.” Ask for the brochure, then type “AED 2.5M maximum” in the WhatsApp inbox. Switch back to voice, request a viewing, select a slot and look for the confirmation in WhatsApp. The practice conversation survives a tab refresh. New lead resets the conversation. Practice bookings are separate from live records.

[Layla sales instructions](LAYLA.md) cover English and Arabic discovery, objections, follow-up and escalation. [Provider and Ringg setup](RINGG.md) describes the live tools, credentials, WhatsApp templates and limitations. The guided demo works offline with sample projects. The live page importer sends public URLs to Jina Reader. Check extracted starting prices before use.



Dubai skyline [photo on Unsplash](https://images.unsplash.com/photo-1512453979798-5ea266f8880c).

Additional Unsplash photography: [Jumeirah coast](https://images.unsplash.com/photo-1518684079-3c830dcef090) and [illustrative interior](https://images.unsplash.com/photo-1600607687920-4e2a09cf159d).

The UAE demo uses the [Ringg AI homepage](https://www.ringg.ai/) as a UI reference. The channel icons come from Ringg's public assets at https://assets.ringg.ai/images/icons/hero/ .

**Independent concept. Not made by, affiliated with or endorsed by Ringg AI.** Ringg's logo, trust badges and company details are deliberately not included. All buyers, projects and prices are fictional.

## Latency and quality checks

Run `npm run benchmark` for the local Chrome guided-flow and calendar timings. The benchmark measures typed input to the next animation frame after the response, with two warm-up runs. It excludes AI processing, speech recognition, synthesis, carrier delay and WhatsApp delivery.

The optional practice AI rewrite has a 1.1 second voice deadline and a 2.5 second text deadline. Speech falls back to the browser after 2.2 seconds. A newer turn cancels obsolete requests. For live validation, measure time from the end of the buyer's speech to first audible response, verify interruptions with a real microphone, and confirm message delivery on an opt-in device. Provider tests use fixtures.
