/**
 * Everything the site says, in one place.
 * Copy comes from miljanrubezic.com. `**bold**` and `[label](url)` work in bullets.
 */

export type Job = {
  years: string;
  position: string;
  company: string;
  bullets: string[];
};

export type SceneName = "world" | "stream" | "coin" | "class" | "car";

export type Story = {
  scene: SceneName;
  /** what the sun turns into while this story is showing */
  color: string;
  title: string;
  text: string;
  company: string;
  years: string;
  tools: string[];
  link?: { label: string; href: string };
};

export const person = {
  name: "Miljan Rubežić",
  greeting: "Hello, I am",
  headline: "I develop interactive web solutions",
  email: "info@miljanrubezic.com",
  github: "https://github.com/RubezicM",
  linkedin: "https://www.linkedin.com/in/miljan-rubezic-950687132/",
};

export const seo = {
  /** The address the site will live at. Canonical link, sitemap and share image all use it. */
  url: "https://miljanrubezic.com",
  title: "Miljan Rubežić, Full-stack Developer",
  description:
    "Full-stack dev Miljan Rubežić builds polished Next.js / React interfaces, custom WordPress plugins, and seamless user experiences.",
};

export const about =
  "Hey! I'm Miljan, a full-stack developer who builds sleek interfaces and wrangles backend chaos. I specialize in React, Next.js, WordPress, and making the web behave nicely across screens big and small. If you need a reliable dev who gets things done without the drama, let's talk.";

export const stories: Story[] = [
  {
    scene: "world",
    color: "#b9a7f7",
    title: "A metaverse in the browser",
    text: "I led the integration of a browser-based metaverse platform, using Next.js and external avatar services to deliver immersive experiences across platforms.",
    company: "Welt Der Wunder",
    years: "2023–2025",
    tools: ["Next.js", "Avatar services"],
  },
  {
    scene: "stream",
    color: "#ffc42e",
    title: "3D streamed as pixels",
    text: "I deployed a Pixel Streaming pipeline that brings high-fidelity 3D rendering directly into the browser.",
    company: "Welt Der Wunder",
    years: "2023–2025",
    tools: ["Pixel Streaming", "3D"],
  },
  {
    scene: "coin",
    color: "#6bd08f",
    title: "Crypto donations in WordPress",
    text: "I engineered a Web3 donation plugin that lets people contribute crypto coins from within WordPress platforms.",
    company: "Welt Der Wunder",
    years: "2023–2025",
    tools: ["Web3", "WordPress"],
  },
  {
    scene: "class",
    color: "#ff9175",
    title: "A frontend class for people with disabilities",
    text: "I designed the curriculum and taught the training program every week, alongside mentoring junior developers and running technical interviews.",
    company: "Harmonity Group",
    years: "2022–2023",
    tools: ["Curriculum", "Mentoring"],
  },
  {
    scene: "car",
    color: "#f7a6c8",
    title: "Car booking with a chauffeur",
    text: "I contributed to the Europcar Serbia booking platform: complex booking logic, plus a module for monthly chauffeur service.",
    company: "Tutor",
    years: "2019–2021",
    tools: ["Booking flows", "UI/UX"],
    link: { label: "Visit europcar.rs", href: "https://europcar.rs" },
  },
];

/**
 * Newest first. To add a newer role, put it at the top:
 * { years: "2025–now", position: "…", company: "…", bullets: ["…"] },
 */
export const jobs: Job[] = [
  {
    years: "2023–2025",
    position: "Frontend Developer",
    company: "Welt Der Wunder",
    bullets: [
      "Led integration of a browser-based metaverse platform using **Next.js** and external avatar services to deliver immersive, cross-platform user experiences.",
      "Launched multiple platforms for the company, including business websites, a social network platform and e-commerce solutions, using **Next.js**, **Strapi** and **WordPress**.",
      "Deployed a **Pixel Streaming** pipeline for high-fidelity 3D rendering directly in the browser.",
      "Engineered headless WooCommerce and CMS integrations with **Next.js & TypeScript**, backed by custom **REST API** endpoints to streamline data flow.",
      "Engineered a **Web3 donation plugin**, enabling crypto-coin contributions inside WordPress platforms.",
    ],
  },
  {
    years: "2022–2023",
    position: "Web Developer",
    company: "Harmonity Group",
    bullets: [
      "Built interactive **front-end applications** with **React** and integrated wallet support for NFT and crypto functionality.",
      "Enhanced multiple **WordPress websites**, building custom features beyond standard page builders (e.g. Elementor) using **PHP**, **MySQL** and **jQuery**.",
      "Designed and delivered a weekly frontend training program for individuals with disabilities, creating a structured learning curriculum.",
      "Conducted **technical interviews** and mentored junior developers, fostering growth through guided sessions and peer learning.",
      "Actively contributed to **UI/UX planning** and technical architecture decisions across projects, and to modernizing legacy JavaScript applications to a modern **React** architecture.",
    ],
  },
  {
    years: "2019–2021",
    position: "Frontend Developer",
    company: "Tutor",
    bullets: [
      "Developed an internal web app for language learning using **Svelte** for the frontend and **PHP/MySQL** for the backend.",
      "Implemented UI/UX features and enhancements using **JavaScript**, **jQuery** and **React**.",
      "Led **UI/UX** improvements and enhanced booking flows for a smoother user experience.",
      "Greatly contributed to the [europcar.rs](https://europcar.rs) car booking platform, with complex booking system logic and a monthly chauffeur service module.",
      "Enhanced interactivity with filters, sliders and dynamic form inputs.",
      "Ensured platform stability and performance through consistent troubleshooting and support.",
    ],
  },
];

export const services = [
  {
    title: "Frontend Development",
    text: "I build clean, responsive interfaces that feel fast and behave well across screens. My stack of choice is React, Next.js, and whatever tool gets the job done right. I focus on clarity, consistency, and small UX details that quietly improve everything.",
  },
  {
    title: "Full-Stack Development",
    text: "From API to pixel, I design systems that talk to each other seamlessly. I handle both the architecture and the interface, making sure performance and UX aren't fighting. You bring the idea, I'll deliver the whole thing.",
  },
  {
    title: "WordPress Development",
    text: "I craft WordPress sites that don't feel like WordPress. Custom plugins, theme logic, third-party integrations. My builds are clean and made to scale without surprises.",
  },
  {
    title: "UI/UX Implementation",
    text: "I take wireframes and prototypes and turn them into polished, production-ready UI. With a keen eye for spacing, typography, and flow, I make sure designs don't just look good, they work great too.",
  },
];

export const skills = ["CSS", "JavaScript", "TypeScript", "React", "Next.js", "Tailwind CSS", "PHP", "WordPress", "Node.js", "Figma"];
