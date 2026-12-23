# miljanrubezic v2

```bash
pnpm install
pnpm dev      # http://localhost:3000
```

Next.js, React, three.js and Lenis. No CMS and no environment variables.

- `content/site.ts`: all copy, jobs, stories, services and skills. To add a job, put it at the top of `jobs`.
- `components/Hat.tsx`, `lib/hat.ts`, `lib/thumb.ts`: the hat outline in Contact, the 3D hat and the thumbs up.
- `lib/world.ts`: the shared clock, pointer and sun. Each section claims the sun while it is on screen (`components/useSunClaim.ts`).
- `lib/avatar.ts`: the 3D avatar. Lighting, gaze and facial expressions (`FACES`).
- `lib/matrix.ts`: the dot pictures in the work section.
- `components/Stage.tsx`: the frame loop, and where the avatar stands (`poseFor`).
- `content/site.ts` → `seo.url`: the public address, used by the canonical link, `robots.txt`, the sitemap and `public/og.jpg`.
- `app/globals.css`: the day's colours are the variables at the top (`--morning` to `--dusk`).
- `components/Logo.tsx`: the logo. Its static twin for the favicon is `public/icon.svg`.
