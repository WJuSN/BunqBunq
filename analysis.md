You are implementing a new feature in our existing Bunq + Anthropic + AWS + Maps hackathon app.

Feature name:
Afterglow

Tagline:
Your year in friends, funds, and questionable decisions.

Important implementation constraint:
Do not restructure the project.
Do not redesign the backend architecture.
Do not create a parallel architecture.
Do not change the existing Postgres schema.
Do not add new database tables/columns unless absolutely impossible to avoid, and ask first before doing so.
Do not rename existing entities, routes, services, models, or folders.
Adapt this feature to the architecture and patterns already present in the repository.

You must first inspect the current project structure and current Postgres data model before implementing anything.

The feature must be implemented through a newly created logical agent called:

data_analysis_agent

This agent is responsible for the Afterglow feature:
1. Reading the required data from Postgres.
2. Computing deterministic analytics and metrics.
3. Creating structured insight/card data.
4. Applying privacy redaction rules.
5. Passing verified metrics to the existing Anthropic/AI orchestration layer only for captions, summaries, awards, and playful copy.
6. Returning a clean response payload for the frontend to present to the user.

The data_analysis_agent must conform to the existing agent/orchestrator architecture already present in the app. If there is already an agents folder, orchestrator service, tool interface, or Anthropic service wrapper, integrate the data_analysis_agent there. Do not create a separate incompatible pattern.

Context:
The app is a mobile-first “Night Out Pool” web app. Users create shared nights out, pool money via bunq.me links, collect preferences, let AI propose plans, pay from a shared organiser pool, upload receipts, tag receipt items to attendees, track withdrawals/top-ups/refunds, and settle fairly at the end.

Existing architecture:
- frontend/ — Next.js App Router, TypeScript, Tailwind, shadcn/ui, mobile-first PWA UI
- backend/ — FastAPI, Postgres, Bunq client, Anthropic orchestrator, webhooks, ledger service
- infra/ — optional AWS/CDK/Terraform
- docs/ — notes and architecture

But do not blindly create new files based on this list. Inspect the actual repo first and fit into the existing structure.

Core goal:
Generate a personalized yearly social-financial recap from the user’s night-out data. The feature should turn ledger/payment/receipt/event data into funny, emotional, shareable insights:
- who the user went out with most
- who their strongest social duo was
- what they spent on
- their most chaotic night
- their top venues
- their late-night spending habits
- their group roles/personality
- group awards
- funny AI-generated summaries and roasts

Do not call this feature “Wrapped”.
Do not copy Spotify branding.
The product name is Afterglow.

Screen title:
Your Afterglow is ready

Subtitle:
Friends, funds, and questionable decisions.

Share line:
Made from real nights, real receipts, and real financial chaos.

Primary implementation principle:
Metrics first, AI second.

All numbers, rankings, totals, names, venues, and events must come from Postgres data.
The AI must never invent facts.
The AI should only turn already-computed metrics into funny copy, award names, captions, summaries, and predictions.

Postgres is the source of truth:
The data_analysis_agent should use the existing Postgres database as its main source of information.

Use existing data where available:
- night_outs
- participants
- payments
- ledger_entries
- receipts
- receipt_items
- venues
- plans / itinerary_items
- confirmations
- withdrawals
- topups
- refunds
- users / profiles
- group memberships
- bunq payment references
- pool account transactions

The exact table/model names may differ. Inspect the current schema and map the analytics to the actual existing data model.

Allowed contextual inputs:
The data_analysis_agent may also receive contextual information required to run the analysis:
- authenticated user id
- selected year
- selected group id, if group mode
- privacy settings
- demo mode flag
- current user profile/display preferences
- app configuration
- feature flags

Do not use external APIs for analytics unless the data is already stored in Postgres. Bunq should remain the payment execution/reconciliation layer. For Afterglow, use the app’s stored ledger and transaction records from Postgres.

Feature modes:
1. Personal Afterglow
   Recap for one authenticated user for a selected year.

2. Group Afterglow
   Recap for a whole friend group or specific night-out group for a selected year.

Backend requirements:
Implement the data_analysis_agent as a backend logical agent/service that:
- queries Postgres using the existing database/session/ORM pattern
- computes deterministic metrics
- builds typed insight cards
- includes source_metrics for every card
- applies privacy redaction
- optionally calls the existing Anthropic service/orchestrator for copy generation
- returns a structured JSON response to the frontend

If there is already an agent registry or orchestrator:
- register data_analysis_agent there
- expose its functionality through the existing API routing style
- do not create an unrelated orchestration layer

If there is already a backend service pattern:
- follow that pattern
- do not introduce unnecessary abstractions

Suggested logical responsibilities:
- data_analysis_agent.load_source_data(...)
- data_analysis_agent.compute_metrics(...)
- data_analysis_agent.build_cards(...)
- data_analysis_agent.apply_privacy(...)
- data_analysis_agent.generate_ai_copy(...)
- data_analysis_agent.get_personal_afterglow(...)
- data_analysis_agent.get_group_afterglow(...)

API endpoints:
Use the existing backend routing conventions. If these routes fit the existing style, implement:

- GET /api/afterglow/{year}
  Returns the authenticated user’s personal Afterglow for that year.

- GET /api/afterglow/group/{group_id}/{year}
  Returns the group Afterglow for a group/year.

- POST /api/afterglow/{year}/generate
  Computes or refreshes Afterglow metrics and AI captions.

- POST /api/afterglow/{year}/share-card
  Generates a shareable card payload or image export data.

- GET /api/afterglow/{year}/privacy
  Returns privacy settings for the recap.

- PATCH /api/afterglow/{year}/privacy
  Updates privacy controls.

If the existing route structure uses a different convention, adapt to it. Do not force this exact structure if it conflicts with the existing app.

Frontend requirements:
The UI will be constructed by the agent, but only make frontend changes needed for this feature.

Allowed frontend changes:
- Add an Afterglow page/route.
- Add Afterglow UI components.
- Add a small panel/card/button on the main homepage/dashboard to access Afterglow.
- Add API client functions for Afterglow.
- Add minimal styling needed for the feature.

Do not redesign unrelated pages.
Do not modify core existing flows unless necessary.
Do not break the existing Night Out Pool flow.

The homepage/dashboard should include a new entry panel such as:

Title:
Afterglow

Subtitle:
Your year in friends, funds, and questionable decisions.

CTA:
View your Afterglow

UI direction:
Build a mobile-first story/card experience, not a dashboard.

Visual direction:
- full-screen vertical story cards
- bold typography
- large numbers
- animated progress indicators
- swipe or next/previous navigation
- friend avatars
- venue cards
- receipt/item cards
- share buttons
- privacy controls before sharing
- “Why this?” details for each insight
- export/share card as image or HTML if feasible

Main frontend screens:
1. Afterglow Landing
   - “Your Afterglow is ready”
   - Year selector
   - Personal Afterglow button
   - Group Afterglow button

2. Story Experience
   Use cards in this order:
   - Intro card
   - Total nights card
   - Total pooled/spent card
   - Best friend card
   - Duo of the Year / No Labels card, only if enabled
   - Night-out personality card
   - Top category / signature order card
   - Danger hour card
   - Top venue card
   - Most chaotic night card
   - Group awards card if group mode
   - 2027 prediction card
   - Share/private controls card

3. Detail View
   For each card, allow “Why this?”
   Show the source_metrics used to generate that insight.

4. Share Panel
   Let the user choose:
   - hide money
   - hide names
   - anonymous mode
   - wholesome caption
   - roast caption
   - export image/card

Data model / output schema:
The data_analysis_agent should return a structured JSON object like this:

{
  "year": 2026,
  "user_id": "user_123",
  "mode": "personal",
  "headline": "Your 2026 Afterglow",
  "subtitle": "Friends, funds, and questionable decisions.",
  "summary": {
    "total_nights": 37,
    "total_pooled": 842.60,
    "total_spent": 791.20,
    "total_refunded": 51.40,
    "total_topups": 9,
    "total_receipts_uploaded": 28,
    "total_receipt_items_tagged": 214,
    "unique_friends": 18,
    "unique_venues": 22,
    "cities": ["Amsterdam", "Rotterdam"]
  },
  "cards": [],
  "personalities": [],
  "awards": [],
  "friend_insights": [],
  "venue_insights": [],
  "time_insights": [],
  "money_insights": [],
  "chaos_insights": [],
  "ai_captions": {},
  "privacy": {}
}

Cards must be typed objects like:

{
  "id": "best_friend",
  "type": "friend",
  "title": "Your Night-Out Bestie",
  "primary_value": "Sara",
  "secondary_value": "18 nights together",
  "caption": "At this point, you’re basically a subscription.",
  "confidence": 0.98,
  "source_metrics": {
    "shared_nights_count": 18,
    "shared_receipt_items": 42,
    "shared_spend": 286.40
  }
}

Every insight card must include source_metrics so the UI can explain “Why this?”

Privacy requirements:
This feature can feel personal, so build privacy controls from the start.

Add or reuse privacy settings if they already exist:
- hide_money_amounts
- hide_friend_names
- private_mode
- allow_group_mentions
- allow_roast_mode
- allow_relationship_style_cards
- allow_share_cards
- anonymize_on_export

If no persistent privacy-settings table exists, do not create a new database table without checking first. For hackathon MVP, privacy settings may be stored in existing user preferences if available, or handled as request/client state.

Never assert sensitive relationship status as fact.
Do not say “this is your girlfriend/boyfriend.”
Use playful but safe language:
- Duo of the Year
- No Labels, Just Receipts
- Plus-One Energy
- The Algorithm Has Questions
- Basically a Package Deal

Relationship-coded cards should only be based on observable app behavior:
- shared nights
- one-on-one nights
- shared receipt items
- mutual confirmations
- repeated plus-one behavior

Always phrase this as playful pattern analysis, not factual relationship inference.

When allow_relationship_style_cards=false:
- Do not generate “No Labels, Just Receipts”
- Replace with “Duo of the Year” or “Most Frequent Friend”

When hide_money_amounts=true:
- Replace exact amounts with vague ranges:
  - under €50
  - €50–€100
  - over €100
- Or show percentages only.

When hide_friend_names=true:
- Replace names with:
  - Friend A
  - Friend B
  - Your top friend
  - Your favorite duo

When private_mode=true:
- Disable share export
- Hide friend names
- Hide exact money
- Hide venue names if needed

Metrics to compute:

1. Total activity metrics
- total_nights
- total_confirmed_nights
- total_withdrawn_nights
- total_unique_friends
- total_unique_groups
- total_unique_venues
- total_unique_cities
- total_receipts
- total_receipt_items
- total_plan_changes
- total_topups
- total_refunds

2. Money metrics
- total_pooled
- total_spent_from_pool
- total_refunded_to_user
- total_user_contributed
- total_user_topups
- average_cost_per_night
- most_expensive_night
- cheapest_night
- biggest_single_contribution
- smallest_settlement
- total_after_midnight_spend
- danger_hour_spend
- danger_hour
- most_expensive_category
- most_frequent_category
- biggest_overspend_night
- biggest_leftover_refund
- number_of_times_pool_went_below_threshold
- number_of_times_user_triggered_or_joined_topup

3. Friend/social metrics
For each friend:
- shared_nights_count
- shared_spend_total
- shared_receipt_items_count
- shared_venues_count
- one_on_one_nights_count
- mutual_confirmation_rate
- average_cost_when_together
- taxi_shared_count
- food_shared_count
- activity_shared_count
- late_night_shared_count
- friend_score
- duo_score

Best friend formula:
best_friend = friend with highest shared_nights_count.

Tie-breakers:
1. shared_receipt_items_count
2. shared_spend_total
3. mutual_confirmation_rate

Duo score:
duo_score =
  shared_nights_count * 3
  + one_on_one_nights_count * 2
  + shared_receipt_items_count * 0.3
  + shared_venues_count * 0.5
  + mutual_confirmation_rate * 5

Use this to generate:
- Duo of the Year
- No Labels, Just Receipts
- Plus-One Energy
- Basically a Package Deal

Do not call anyone girlfriend/boyfriend.

4. Venue metrics
For each venue:
- visit_count
- total_spend
- average_spend_per_visit
- number_of_group_visits
- number_of_late_night_visits
- refund_ratio
- chaos_score_at_venue
- category

Generate:
- Top Venue
- Most Expensive Venue
- Best Value Venue
- Most Chaotic Venue
- Venue You Somehow Always End Up At

5. Receipt/item metrics
From receipt_items:
- top_item
- top_item_count
- top_category
- snack_count
- snack_spend
- drink_spend
- taxi_spend
- activity_spend
- late_night_food_spend
- most_split_item
- item_user_was_tagged_on_most
- most_chaotic_receipt based on edits/tags/items/participants

Generate:
- Signature Order
- Snack Goblin
- The Receipt That Broke the Group
- Most Split Item
- Fries Fear You

6. Time metrics
- most_active_month
- most_expensive_month
- quietest_month
- favorite_day_of_week
- favorite_start_hour
- latest_payment_time
- latest_venue_time
- longest_social_streak
- longest_gap_between_nights
- average_join_lead_time
- last_minute_join_count

Generate:
- Danger Hour
- Peak Social Streak
- Most Expensive Month
- Favorite Night of the Week
- Last-Minute Legend

7. Chaos metrics
For each night_out:
chaos_score =
  plan_changes * 2
  + topups_count * 3
  + withdrawals_count * 3
  + receipt_edits_count * 1
  + over_budget_percentage * 5
  + venue_changes_count * 2
  + late_payments_count * 1
  + attendance_flip_count * 2

Generate:
- Most Chaotic Night
- The Night That Should Have Been Cheaper
- The Taxi That Changed Everything
- The Receipt That Broke the Group
- Just One More Place Award

8. Personality classification
Assign each user one or more archetypes based on computed metrics.

Possible archetypes:

The Planner:
- high early_confirmation_rate
- high venue_vote_count
- low withdrawal_rate

The Last-Minute Legend:
- high last_minute_join_count
- high late_confirmation_rate

The Snack Goblin:
- high snack_count
- high late_night_food_spend
- many snack receipt tags

The Refund Wizard:
- high total_refunded_to_user
- high leftover_refund_rate

The Top-Up Terror:
- high topup_count
- present during many low-pool events

The Reliable One:
- high fast_payment_rate
- high confirmation_rate
- low withdrawal_rate

The Chaos Coordinator:
- present at high-chaos-score nights
- many plan changes or receipt edits

The Vibes Investor:
- high spend on activities/tickets/karaoke/bowling/events

The Taxi Survivor:
- high taxi_spend
- high late-night taxi count

The Group CFO:
- often organiser
- paid vendors from pool
- uploaded receipts
- handled settlement

The Receipt Detective:
- uploaded or edited many receipts
- tagged many line items

The Soft Launch Candidate:
- only if relationship-style cards enabled
- high duo_score with one person
- high one_on_one ratio
- phrase playfully and non-factually

Return personality objects like:

{
  "archetype": "Snack Goblin",
  "score": 0.87,
  "evidence": {
    "snack_items": 31,
    "late_night_food_spend": 96.80,
    "top_item": "fries"
  },
  "caption": "Fries fear you."
}

9. Group Afterglow metrics
For a group, compute:
- total_group_nights
- total_group_pooled
- total_group_spent
- total_group_refunded
- total_group_topups
- average_cost_per_person
- top_group_venue
- favorite_activity_type
- most_chaotic_group_night
- biggest_group
- smallest_group
- most_common_neighborhood_or_city
- most_under_budget_night
- most_over_budget_night
- total_receipt_items_tagged
- total_disputes_avoided, approximate as number of receipt item tags or settlement events

Group awards:
- Group CFO: organiser / payer / receipt uploader with highest score
- The Closer: fastest confirmer
- The Ghost: most withdrawals
- Snack Captain: most food tags
- Navigator: most venue choices or itinerary votes
- Sponsor: covered/requested on behalf of others most often
- Equalizer: got most refunds
- Wildcard: most spontaneous joins
- Receipt Detective: most receipt edits/tags
- Budget Breaker: present at most overspent nights
- Chaos Magnet: highest average chaos score on nights attended

AI generation requirements:
Use Anthropic only after the data_analysis_agent has computed metrics.

The AI should produce:
- funny captions
- card titles
- award names
- 3-sentence yearly summary
- roast mode text if enabled
- wholesome mode text if selected
- 2027 prediction

Never ask AI to calculate totals.
Never let AI invent amounts, friends, venues, nights, or relationships.
Pass only structured metrics and ask it to verbalize them.

Use the existing Anthropic service/orchestrator in the project.
Do not create a separate Anthropic integration if one already exists.

AI prompt:

System:
You are the copywriter for Afterglow, a playful yearly social-financial recap inside a group night-out banking app. You turn verified metrics into funny, concise, shareable captions. You must not invent facts, amounts, people, venues, or relationships. Do not assert romantic relationships. If relationship-style insights are enabled, use playful wording like “Duo of the Year,” “Plus-One Energy,” or “No Labels, Just Receipts.” Keep captions short and punchy.

User:
Here are verified metrics:
{metrics_json}

Generate:
- 1 headline
- 1 subtitle
- 8 to 15 card captions
- 3 personality captions
- 5 award captions
- 1 wholesome summary
- 1 roast summary if roast mode is enabled
- 1 playful prediction for next year

Return strict JSON only.

Caption style examples:
- “Friendship, now with receipts.”
- “At this point, you’re basically a subscription.”
- “The ledger has questions.”
- “Fries fear you.”
- “Your wallet deserves a bedtime.”
- “No labels, just receipts.”
- “Somehow, everyone survived.”
- “You said ‘one drink.’ The data disagrees.”

Required MVP cards:
Implement at least these cards for the hackathon demo.

Card 1:
Title: “Your 2026 Afterglow”
Caption: “Friends, funds, and questionable decisions.”

Card 2:
Title: “You went out {total_nights} times”
Caption: “That’s {total_nights} chances to say ‘I’m only staying for one drink.’”

Card 3:
Title: “You pooled €{total_pooled}”
Caption: “Friendship, now with receipts.”

Card 4:
Title: “Your Night-Out Bestie”
Primary: {best_friend_name}
Caption: “{shared_nights_count} nights together. At this point, you’re basically a subscription.”

Card 5:
Title: “No Labels, Just Receipts”
Primary: {duo_name}
Caption: “You two were each other’s most common plus-one. The ledger has questions.”
Only show this if allow_relationship_style_cards=true.
Otherwise show “Duo of the Year.”

Card 6:
Title: “Your Personality”
Primary: {archetype}
Caption examples:
- Snack Goblin: “Fries fear you.”
- Reliable One: “You paid fast, confirmed early, and kept the group emotionally stable.”
- Last-Minute Legend: “You joined late, showed up anyway, and somehow made it work.”
- Top-Up Terror: “The pool saw you coming.”

Card 7:
Title: “Your Danger Hour”
Primary: “{danger_hour}:00”
Caption: “You spent €{danger_hour_spend} around this hour. Your wallet deserves a bedtime.”

Card 8:
Title: “Most Chaotic Night”
Primary: {night_name}
Caption: “{venue_changes} venues. {topups} top-ups. {receipt_edits} receipt edits. Somehow, everyone survived.”

Card 9:
Title: “Your Top Venue”
Primary: {venue_name}
Caption: “You ended up here {visit_count} times. Coincidence? The data says no.”

Card 10:
Title: “2027 Prediction”
Caption: AI-generated from the user’s actual computed patterns.

Additional card inspiration:
These are examples only. If the data supports stronger comparisons, create better ones.

Money cards:
- You pooled €842.60 — Friendship, now with receipts.
- Your average night cost €22.76 — Honestly, not terrible. Mostly.
- Your biggest night was €142.30 — A financial side quest.
- Your smallest settlement was €0.43 — Petty? Precise.
- You got €51.40 back in refunds — The rare happy ending.
- Your pool needed 9 top-ups — The group chat was fighting for its life.

Friend cards:
- Your Night-Out Bestie: Sara — 18 nights together. At this point, you’re basically a subscription.
- Your Most Expensive Friendship: Daniel — Friendship isn’t measured in money, but yours cost €612.40.
- The Fastest Payer: Noor — Paid before the notification finished loading.
- The Ghost: Max — Confirmed, vanished, reappeared in the receipts.
- Your Taxi Buddy: Emma — Nothing says friendship like splitting a ride at 02:13.

Duo / relationship-coded cards:
- No Labels, Just Receipts — You and Maya were each other’s most common plus-one. The ledger has questions.
- Plus-One Energy — You two showed up together so often the app started assuming it.
- The Algorithm Has Questions — 14 nights. 9 shared taxis. 22 tagged items. We’re not saying anything.
- Basically a Package Deal — Where one of you appeared, the other was usually nearby.

Personality cards:
- Snack Goblin — You were tagged on 31 snack items. Fries fear you.
- The Reliable One — You paid fast, confirmed early, and kept the group emotionally stable.
- Last-Minute Legend — You joined late, showed up anyway, and somehow made it work.
- Top-Up Terror — The pool saw you coming.
- Chaos Coordinator — If the plan changed three times, you were probably there.
- Group CFO — You handled the money, the receipts, and everyone’s excuses.
- Taxi Survivor — Your wallet spent more time in cars than venues.

Chaos cards:
- Most Chaotic Night: Karaoke Friday — 4 venues. 3 top-ups. 11 receipt edits. Somehow, everyone survived.
- The Taxi That Changed Everything — One ride. Three people. Four settlement edits.
- The Receipt That Broke the Group — 17 items. 6 people. 0 clean splits.
- The Night That Should Have Been Cheaper — Started as coffee. Ended as dinner, drinks, karaoke, and a taxi.

Time cards:
- Your Danger Hour: 01:00 — You spent €217.10 around this hour. Your wallet deserves a bedtime.
- Your Favorite Night: Friday — Shocking absolutely no one.
- Your Peak Social Streak — 4 nights out in 9 days. Respectfully, rest.
- Your Most Expensive Month: May — May was not financially gentle.

Venue cards:
- Your Top Venue: Café de Spelonk — You ended up here 7 times. Coincidence? The data says no.
- Most Expensive Venue: Karaoke Palace — The mic was free. The night was not.
- Best Value Venue: Burger Bar — Maximum vibes per euro.
- The “Why Are We Here Again?” Venue — Somehow, everyone always agreed to go back.

Demo data / pre-populated fake data requirement:
For this feature to work in the hackathon demo, we need pre-populated fake data.

Important:
The fake data must be inserted according to the current Postgres schema.
Do not change the database schema.
Do not create new tables just for fake data.
Do not edit existing model definitions unless absolutely necessary and approved.

Before creating demo data:
1. Inspect the current Postgres schema.
2. Identify the existing tables/models for users, night outs, participants, payments, ledger entries, receipts, receipt items, venues, confirmations, top-ups, refunds, and withdrawals.
3. Map the Afterglow analytics variables to the existing tables and fields.
4. Create an idempotent seed script using the existing schema.

The seed script should:
- be safe to run multiple times
- tag or namespace demo records clearly if the schema has a suitable field
- avoid deleting real data
- avoid mixing demo data with real user data unless AFTERGLOW_DEMO_MODE=true
- create enough data to demonstrate all cards
- allow future data to be added to the same database normally

Use a flag:
AFTERGLOW_DEMO_MODE=true

If the app already has a seeding mechanism, use that existing mechanism.
If the app already has factories/fixtures, use those.
Do not invent a new seeding system if one already exists.

Create demo data with:
- 1 primary demo user
- 8 friends
- 12 nights out
- at least 20 payments or ledger entries
- 10 receipts
- 60 receipt items
- 8 venues
- 3 cities
- at least one chaotic night
- one clear best friend
- one clear duo
- one snack-heavy pattern
- one danger hour
- one top venue
- one group award set
- enough refunds/top-ups/withdrawals to demonstrate money and chaos metrics

The demo data should support:
- Personal Afterglow
- Group Afterglow
- Best Friend card
- Duo card
- Personality card
- Danger Hour card
- Most Chaotic Night card
- Top Venue card
- Group Awards card
- 2027 Prediction card

We should be able to add more real or fake data later without changing schema.

Testing:
Write tests that fit the existing test framework.

Required tests:
- best friend calculation
- duo score calculation
- chaos score calculation
- personality classification
- money totals
- danger hour calculation
- privacy redaction
- AI input does not contain hidden/private fields when privacy mode is on
- relationship cards are disabled when allow_relationship_style_cards=false
- demo mode produces stable outputs
- seed script is idempotent or at least does not duplicate records unsafely

If tests are too much for the hackathon timebox, prioritize:
1. metrics calculations
2. privacy redaction
3. demo data stability

Acceptance criteria:
The implementation is done when:
- The repository structure remains intact.
- The existing database schema remains intact.
- The data_analysis_agent exists and fits the current architecture.
- The data_analysis_agent reads from Postgres as source of truth.
- A user can open /afterglow or the equivalent route following the existing routing style.
- The homepage/dashboard has a small Afterglow entry panel.
- The app generates a year recap from backend metrics.
- The recap shows at least 8 story cards.
- The cards include computed metrics and AI captions.
- Each card has source_metrics for “Why this?”
- The user can toggle privacy settings.
- Demo mode works from pre-populated Postgres fake data.
- Group Afterglow works for the seeded group.
- The UI is polished, mobile-first, and pitch-ready.
- The feature does not call itself “Wrapped.”
- The AI does not invent facts.
- Relationship-style content is playful and optional, not factual or creepy.
- Future data can still be added to Postgres normally without schema changes.

Implementation order:
1. Inspect project structure.
2. Inspect current Postgres schema/models.
3. Identify existing agent/orchestrator patterns.
4. Add data_analysis_agent following existing architecture.
5. Add deterministic metric computation from Postgres.
6. Add demo seed data using existing schema only.
7. Add API route(s) using existing routing style.
8. Add frontend Afterglow route and story cards.
9. Add homepage/dashboard panel to access Afterglow.
10. Add privacy controls.
11. Add AI captions through existing Anthropic service.
12. Add tests for metrics, privacy, and demo mode.
13. Do a final pass to ensure no schema or architecture restructuring happened.

Build this now.