# Connecting Layla to Ringg

The guided browser demo and the live tools are separate. A practice conversation never contacts a buyer. The local service does not publish itself or change Ringg settings. Live agents need a reachable authenticated tool, verified identity and approved content.

## First model test

Use Node 24 and Chrome. Run `npm ci`, `npm test`, then `npm start`. Open http://127.0.0.1:8787/dubai/. Use fictional data. Add GEMINI_API_KEY or SARVAM_API_KEY to .env and restart. Check the AI replies box to let the provider rewrite guided replies with the latest preferences and up to 16 recent turns. Action results stay deterministic. If a draft changes numeric figures or the API fails, practice falls back to the scripted response. Voice sends the final sentence to the configured speech service. Turning Voice off disables narration.

The default with both keys is Sarvam for English and Gemini for Arabic. Override text and English speech independently with LAYLA_CHAT_PROVIDER and LAYLA_VOICE_PROVIDER, either sarvam or gemini. With only Sarvam, Arabic narration uses browser speech. The model IDs are configurable in .env.example. Check account availability before a live pitch.

## Agent configuration

1. Configure a Ringg voice agent and WhatsApp agent for the same developer and buyer identity. Put the contents of LAYLA.md in both agent instructions. Set RINGG_API_KEY and RINGG_LEAD_AGENT_ID for the optional local test dialler. Assign a funded caller number and connect the WhatsApp business sender in Ringg. Ringg controls real phone audio and recognition. Browser speech configuration does not change a Ringg voice.
2. Set LAYLA_TOOL_SECRET to a random value of at least 32 characters and keep it server-side. Set LAYLA_PROJECTS to a single-line JSON object keyed by exact project name. Example shape using placeholder data:
   ```json
   {"Marina Vista":{"developer":"Example","location":"Dubai Marina","brochure_url":"https://example.org/approved.pdf","details":"Approved project summary with pricing and payment plan"}}
   ```
   Supply developer-approved facts. Web imports and samples cannot become live facts automatically.
3. Expose only POST /tools/layla behind an HTTPS reverse proxy forwarding to 127.0.0.1:8787 with the Host header set to 127.0.0.1:8787. Keep the rest of the local service private. Scope one deployment to one developer. Restrict access and set retention for .layla/context.sqlite. The phone is keyed by HMAC but notes and buyer preferences can contain personal data.
4. In both agents add [Ringg API tools](https://docs.ringg.ai/documentation/build-agents/customize-agent-behaviour/tools/api-tools) with JSON bodies and a static Authorization header containing Bearer followed by the tool secret. Bind phone to the verified sender or callee variable, project to the assigned project, and channel to a static voice or wa value. Never let the model invent an identity or use a different number supplied in chat. The public web widget has no verified identity by default and must stay separate until authenticated.
5. Use static action names in each tool. Map optional dynamic fields only when stated. All actions take phone, project and channel.

| Tool action | Additional fields | When to use |
| --- | --- | --- |
| read | none | Before the conversation and before responding on each turn. Use the current preferences, appointment, slots and message log. |
| update | name, language, source, purpose, unit, budget, finance, mode, next_step, note | Immediately after learning a fact. Send just changed fields and a concise note. Include the last buyer question and response in notes for continuity. |
| reply | text, lang | Pass the latest buyer question to the sales model. Return its text on the current channel through Ringg. This tool cannot book or send messages. |
| message | kind = brochure or details, requested = true | On an explicit WhatsApp request, call during the conversation. Send only once. |
| book | at, mode, confirmed = true, requested = true for WhatsApp confirmation | Use exactly one returned ISO slot after the buyer selects it. Set replace = true only after explicit rescheduling. |
| cancel | at, confirmed = true | Confirm the existing appointment and cancellation first. |
| stop | none | On refusal or wrong number. End outreach and propagate suppression to any external campaigns. |

Use actual tool mentions inserted by Ringg's @ picker. On each turn read first, then update new information, run any requested operation and reply based on its result. If a WhatsApp update arrives during speech, read it on the next voice turn. No mid-sentence push is assumed. Only say a viewing is confirmed when the returned appointment matches. This is a local booking ledger with one slot per project at 11 am and 4 pm Dubai time over the next seven days. Replace this schedule with the developer's calendar before production. No external invitations, video links or CRM writes are generated.

## WhatsApp dispatch

Set WA_TOKEN, WA_PHONE_ID, WA_LANGUAGE and the three WA_*_TEMPLATE names for approved Meta text templates. Each body takes two positional text parameters. The first is the project name. The second is the approved brochure URL, project details, or confirmed appointment information. Use the same registered sender for inbound Ringg chat and outbound Meta calls. Check that your account permits this setup. The brochure is a link, not a file attachment. Agent replies to inbound chat are handled by the connected Ringg WhatsApp agent.

For first contact use approved templates. Never enable an additional Ringg template send for the same operation. A provider message ID means accepted, not delivered. An unknown result should be reconciled in provider logs before retrying. A duplicate claim is suppressed. See [Ringg WhatsApp tools](https://docs.ringg.ai/documentation/build-agents/customize-agent-behaviour/tools/whatsapp-tools) and [Meta template requests](https://www.postman.com/meta/whatsapp-business-platform/request/o65u5m5/send-message-template-text).

Test with a consenting internal number. Verify the WhatsApp message on the device, change the budget by chat, and check the next spoken response. Check the actual call recording and Arabic pronunciation with a native speaker. Before any customer rollout, configure real lead intake, permission and suppression checks, human routing and calendar availability.

### Language and latency checks

Configure a compatible English and Arabic voice pair in [Ringg voice settings](https://docs.ringg.ai/documentation/build-agents/customize-agent-behaviour/voice-and-language). Check that the account actually offers the pair. When the buyer asks to switch, call update with language set to ar or en. Preserve the current question and all facts. Omit lang on reply to inherit the preference, or pass it for a one-turn override. Test both directions on a call and a simultaneous WhatsApp thread. Check the approved WhatsApp template language separately.

Use [Ringg latency trends](https://docs.ringg.ai/api-reference/monitoring/analytics/get-latency-trend) to compare p50 and p95 by version and channel. Also check recordings from the last buyer syllable to the first audible reply, including interruptions. Compare ordinary turns, tool calls and language changes separately. The local benchmark measures guided UI replies only.
