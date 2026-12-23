import { preload } from "react-dom";
import About from "@/components/About";
import Contact from "@/components/Contact";
import Experience from "@/components/Experience";
import Hero from "@/components/Hero";
import Nav from "@/components/Nav";
import Services from "@/components/Services";
import Stage from "@/components/Stage";
import Work from "@/components/Work";

export default function Home() {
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
        <Hero />
        <About />
        <Work />
        <Experience />
        <Services />
        <Contact />
      </main>
    </>
  );
}
