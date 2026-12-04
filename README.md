# OAuth Runway

Look up an app and see what it takes to get your OAuth app approved: the steps, your time, the wait, and what to do when you get stuck.

Live: https://oauth-runway-seven.vercel.app

Code: https://github.com/Kritantasasanroy/oauth-runway

Three guides worth opening first are [Gmail](https://oauth-runway-seven.vercel.app/apps/gmail), [Slack](https://oauth-runway-seven.vercel.app/apps/slack) and [HubSpot](https://oauth-runway-seven.vercel.app/apps/hubspot).

## What it does

There is a library of 100 apps. You can search it by name or website, and filter it by difficulty, by what the provider reviews, and by category. Every guide has a difficulty rating, your hands-on time, the review wait in business days, a checklist that remembers where you stopped, the blockers with fixes, and the sources with the exact lines they came from. Each guide has its own link, copies as Markdown and prints cleanly.

If an app isn't in the library, type its name or website. An agent researches it while you watch and saves a guide you can share, usually in under a minute.

## What I noticed while researching

"Approval" turned out to be two different things. One is whether the provider reviews your app. The other is whether an admin in each customer's company has to allow it, and that one comes back with every new customer. The guides show both.

Some of the facts that matter most are limits that let you launch and then stop you later. Since 22 September 2025, new HubSpot apps stop at 25 installs until they are listed in the marketplace. Slack cut how much channel history apps outside its Marketplace can read, starting with apps created after 29 May 2025, which matters a lot for an agent. Since September 2025 most Salesforce users can't use a connected app their admin hasn't installed. Gmail read access is a restricted scope, so Google wants an independent security assessment every year.

Composio already has setup pages for creating credentials for many of these apps. What I couldn't find in one place was the approval side: how long it takes, what works before it, and why it gets stuck. Each guide ends with what Composio offers for that app, including whether you can use its managed OAuth app while your own is in review.

## How a guide is made

1. Match what you typed to the library or to Composio's toolkit list.
2. Search the web with about ten questions, including limits before approval and recent policy changes.
3. Read up to ten pages, mostly the provider's own docs.
4. Take facts from each page, each with a short quote.
5. Check every quote against its page with plain string matching. Facts that fail are dropped.
6. Write the guide only from the facts that passed.
7. Rate it with fixed rules and attach Composio's details for the app.

Search, page reading, the model and the app catalog all run through Composio. Pages are fetched inside a Composio sandbox. If search is unavailable, the agent starts from pages it already knows and from the app's own documentation index, so most runs still finish.

## Difficulty and time

The model never picks the difficulty. It records facts such as the kind of review, whether a demo video is needed and the longest stated wait, and code adds up points from them. The table is on the "How it works" page, and every guide lists the points it got. Gmail, for example, gets points for the security assessment, the assessor's fee, the demo video, a wait over ten business days and the long setup, which puts it in Very hard.

Time is shown as separate things. Hands-on time is my estimate for the checklist steps. The wait is only what the provider says, and if they say nothing the guide says "Not published". Some providers also need things before you can submit, like a number of active installs.

## How I checked it

Sixteen guides are reviewed by hand against the provider's pages, and a script re-reads those pages and finds every quote again. The other 84 are agent drafts and say so on the page.

I then ran the live agent again on the sixteen without letting it see my guides. It did get a head start there, because for each of these apps I had listed a few official pages it could open. It matched my provider review type on 8, the difficulty on 9, the wait on 12 and admin approval on 6. Half of the review type misses don't change whether users can connect without a review. The bad ones are Gmail, where it missed the yearly security assessment, and Xero, where it missed the connection limits. The full table is on the "How it works" page.

## Limits

The agent only knows what its searches find. During testing it first rated Gmail and Slack as Easy because the pages about caps were pushed out of the reading list, and I changed how pages are picked after that. Drafts have checked quotes but nobody has judged their conclusions. Policies change, so check the date on a guide before you plan a launch around it. Live runs are limited per visitor, and they use a free Composio plan with a cap of five sandboxes at a time. Web search goes through a shared route with an hourly cap.

## What I would do next

Re-read every source on a schedule and show what changed since the last check.

Collect real timelines from developers who went through each review, because published estimates are often missing.

Let people report a wrong line on a guide.

Connect these guides to Composio's toolkit pages, so someone setting up their own OAuth app sees the approval wait before they start.

## Run it

You need Node 22 and a Composio API key.

```bash
npm ci
cp .env.example .env.local   # add COMPOSIO_API_KEY
npm run dev
```

`npm test` runs the tests. `npm run generate -- <slug>` writes one library guide, `npm run add-fact -- <slug> <url> <topic> "<quote>" "<fact>"` adds a fact after checking its quote, `npm run check-sources` re-reads the reviewed guides and finds every quote again, and `npm run evaluate` compares the live agent with the reviewed guides. Without a Blob token, generated guides are saved under `.data/`.

Search uses Composio's keyless Keenable route. If you connect a Keenable key in Composio for the user `oauth-runway`, the app switches to it when the shared hourly limit is reached.
