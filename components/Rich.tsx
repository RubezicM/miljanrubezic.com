import type { ReactNode } from "react";

/** The two bits of markdown the job bullets use: **bold** and [label](url). */
export default function Rich({ text }: { text: string }) {
  const parts: ReactNode[] = text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/).map((s, i) => {
    if (s.startsWith("**")) return <strong key={i}>{s.slice(2, -2)}</strong>;
    const link = s.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link)
      return (
        <a key={i} href={link[2]} target="_blank" rel="noopener noreferrer">
          {link[1]}
        </a>
      );
    return s;
  });
  return <>{parts}</>;
}
