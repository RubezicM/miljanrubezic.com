# miljanrubezic v2

```bash
pnpm install
pnpm dev      # http://localhost:3000
```

Next.js, React, three.js and Lenis. The text comes from Strapi.

Put these in `.env.local`:

| Variable | What it does |
|---|---|
| `NEXT_PUBLIC_STRAPI_GRAPHQL_URL` | Strapi's GraphQL address |
| `STRAPI_API_KEY` | Strapi token that may read the homepage. Keep it secret |
| `NEXT_PUBLIC_GA_ID` | Google Analytics ID. Without it there is no tracking and no cookie banner |

Without the Strapi values the site uses the backup text in `content/site.ts`. New text in Strapi shows up within about an hour.

Pushing to `main` deploys the site (`.github/workflows/deploy.yml`). Pushing to `redesign` only test-builds the Docker image.

- `lib/strapi.ts`: loads the text from Strapi: hero, about, jobs, services, skills, contact and SEO.
- `content/site.ts`: the stories in "Things I've built", and the backup for everything Strapi provides.
- `components/Consent.tsx`: the cookie banner. Google Analytics loads only after a yes.
- `components/Hat.tsx`, `lib/hat.ts`, `lib/thumb.ts`: the hat outline in Contact, the 3D hat and the thumbs up.
- `lib/world.ts`: the shared clock, pointer and sun. Each section claims the sun while it is on screen (`components/useSunClaim.ts`).
- `lib/avatar.ts`: the 3D avatar. Lighting, gaze and facial expressions (`FACES`).
- `lib/matrix.ts`: the dot pictures in the work section.
- `components/Stage.tsx`: the frame loop, and where the avatar stands (`poseFor`).
- `content/site.ts` → `seo.url`: the public address, used by the canonical link, `robots.txt`, the sitemap and `public/og.jpg`.
- `app/globals.css`: the day's colours are the variables at the top (`--morning` to `--dusk`).
- `components/Logo.tsx`: the logo. Its static twin for the favicon is `public/icon.svg`.
