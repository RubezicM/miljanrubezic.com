import { preload } from "react-dom";
import About from "@/components/About";
import Contact from "@/components/Contact";
import Experience from "@/components/Experience";
import Hero from "@/components/Hero";
import Nav from "@/components/Nav";
import Services from "@/components/Services";
import Stage from "@/components/Stage";
// import Work from "@/components/Work";
import { getContent } from "@/lib/strapi";

/** Look for new text in Strapi at most once an hour. */
export const revalidate = 3600;

export default async function Home() {
  const { person, about, jobs, services, skills } = await getContent();
  // start on the avatar right away instead of after the scripts
  preload("/avatar/avatar.glb", { as: "fetch", crossOrigin: "anonymous" });
  return (
    <>
      <a className="skip" href="#about">
        Skip to content
      </a>
      <Nav />
      <Stage />
      <main>
        <Hero person={person} />
        <About about={about} />
        {/* "Things I've built" is hidden for now. To bring it back, uncomment this, its import and its link in Nav.tsx. */}
        {/* <Work /> */}
        <Experience jobs={jobs} />
        <Services services={services} skills={skills} />
        <Contact person={person} />
      </main>
    </>
  );
}
