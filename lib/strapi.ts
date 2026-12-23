import "server-only";
import { cache } from "react";
import { about, jobs, person, seo, services, skills, type Job } from "@/content/site";

/**
 * The words on the page, from Strapi. Anything Strapi leaves empty comes from content/site.ts.
 * The "Things I've built" stories are not here: each one belongs to a drawing in lib/matrix.ts.
 */
export type Content = {
  person: typeof person & { copyright: string };
  about: string;
  jobs: Job[];
  services: { title: string; text: string }[];
  skills: string[];
  seo: { title: string; description: string; ogTitle: string; ogDescription: string };
};

const HOUR = 3600;

const QUERY = /* GraphQL */ `
  query Site {
    global {
      defaultSeo {
        metaTitle
        metaDescription
        openGraph {
          title
          description
        }
      }
    }
    homepage {
      hero: HeroSection {
        greeting
        headline
        subheadline
      }
      about: AboutMe {
        description
        experiences(pagination: { limit: 100 }) {
          bullets
          company
          duration
          position
        }
      }
      services: ServicesSection {
        services(pagination: { limit: 100 }) {
          title
          description
        }
        skills(pagination: { limit: 100 }) {
          name
          order
        }
      }
      footer {
        email
        github_url
        linkedin_url
        copyright
      }
    }
  }
`;

type Text = string | null | undefined;
type Row<K extends string> = Partial<Record<K, Text>> | null;
type Data = {
  global?: { defaultSeo?: (Row<"metaTitle" | "metaDescription"> & { openGraph?: Row<"title" | "description"> }) | null } | null;
  homepage?: {
    hero?: Row<"greeting" | "headline" | "subheadline">;
    about?: { description?: Text; experiences?: Row<"bullets" | "company" | "duration" | "position">[] | null } | null;
    services?: { services?: Row<"title" | "description">[] | null; skills?: Row<"name" | "order">[] | null } | null;
    footer?: Row<"email" | "github_url" | "linkedin_url" | "copyright">;
  } | null;
};

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", "#39": "'", nbsp: " " };

/** Plain text on one line, without HTML tags. */
const plain = (text: Text) =>
  (text ?? "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&(#39|\w+);/g, (all, name: string) => ENTITIES[name] ?? all)
    .replace(/\s+/g, " ")
    .trim();

/** A markdown list as separate lines, keeping only what components/Rich.tsx can show. */
function bullets(markdown: Text): string[] {
  const items: string[] = [];
  let open = false; // the next line continues the current item
  for (const line of (markdown ?? "").split(/\r?\n/)) {
    const item = line.match(/^\s*(?:[-*+]|\d+[.)])\s+(.*)$/);
    if (item) items.push(item[1]);
    else if (!line.trim()) {
      open = false;
      continue;
    } else if (open) items[items.length - 1] += ` ${line.trim()}`;
    else items.push(line);
    open = true;
  }
  return items
    .map((s) =>
      plain(s.replace(/<(https?:\/\/[^>\s]+)>/g, "$1"))
        .replace(/__([^_]+)__/g, "**$1**")
        .replace(/\\([\\`*_{}[\]()#+\-.!&])/g, "$1")
        // a bare address becomes a link that shows only the domain
        .replace(/(?<!\]\(|\[)https?:\/\/[^\s)\]]*[^\s)\].,;:!?]/g, (url) => `[${url.replace(/^https?:\/\/(www\.)?|\/$/g, "")}](${url})`),
    )
    .filter(Boolean);
}

/** The list from Strapi, or the backup if there is nothing usable in it. */
const listOr = <T>(list: T[], backup: T[]) => (list.length ? list : backup);

function toContent(data: Data): Content {
  const { hero, about: intro, services: offer, footer } = data.homepage ?? {};
  const meta = data.global?.defaultSeo;
  const title = plain(meta?.metaTitle) || seo.title;
  const description = plain(meta?.metaDescription) || seo.description;
  const name = plain(hero?.headline) || person.name;
  const order = (s: Row<"name" | "order">) => (s?.order?.trim() && Number.isFinite(Number(s.order)) ? Number(s.order) : Infinity);

  return {
    person: {
      name,
      greeting: plain(hero?.greeting) || person.greeting,
      headline: plain(hero?.subheadline) || person.headline,
      email: plain(footer?.email) || person.email,
      github: plain(footer?.github_url) || person.github,
      linkedin: plain(footer?.linkedin_url) || person.linkedin,
      copyright: plain(footer?.copyright) || name,
    },
    about: plain(intro?.description).replace(/\*\*/g, "") || about,
    jobs: listOr(
      (intro?.experiences ?? [])
        .map((e) => ({
          years: plain(e?.duration).replace(/\s*-\s*/g, "–"),
          position: plain(e?.position),
          company: plain(e?.company),
          bullets: bullets(e?.bullets),
        }))
        .filter((job) => job.company),
      jobs,
    ),
    services: listOr(
      (offer?.services ?? []).map((s) => ({ title: plain(s?.title), text: plain(s?.description) })).filter((s) => s.title),
      services,
    ),
    skills: listOr(
      [...(offer?.skills ?? [])]
        .sort((a, b) => {
          const [x, y] = [order(a), order(b)];
          return x === y ? 0 : x - y;
        })
        .map((s) => plain(s?.name))
        .filter(Boolean),
      skills,
    ),
    seo: {
      title,
      description,
      ogTitle: plain(meta?.openGraph?.title) || title,
      ogDescription: plain(meta?.openGraph?.description) || description,
    },
  };
}

async function load(url: string, key: string): Promise<Data> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({ query: QUERY }),
    signal: AbortSignal.timeout(10_000),
    next: { revalidate: HOUR },
  });
  if (!res.ok) throw new Error(`Strapi answered ${res.status}`);
  const { data, errors } = (await res.json()) as { data?: Data | null; errors?: { message: string }[] };
  if (errors?.length) throw new Error(`Strapi: ${errors.map((e) => e.message).join("; ")}`);
  if (!data?.homepage) throw new Error("Strapi sent no homepage. Is it published, and may the token read it?");
  return data;
}

export const getContent = cache(async (): Promise<Content> => {
  const url = process.env.NEXT_PUBLIC_STRAPI_GRAPHQL_URL;
  const key = process.env.STRAPI_API_KEY;
  if (!url || !key) {
    console.warn("Strapi is not configured, using the backup text in content/site.ts");
    return toContent({});
  }
  try {
    return toContent(await load(url, key));
  } catch (error) {
    // On the live server, failing the refresh makes Next.js keep serving the last good page.
    const live = process.env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build";
    if (live) throw error;
    console.warn("Strapi failed, using the backup text in content/site.ts.", error);
    return toContent({});
  }
});
