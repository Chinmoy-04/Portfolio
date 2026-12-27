import { FigureSlot } from "@/components/figure/FigureSlot";
import { profile } from "@/content/profile";
import { CopyEmail } from "./CopyEmail";

/*
  The end of the page, laid out like its opening: the figure's landscape above,
  and the words at the foot of the screen. The @ gathers on data-figure-spot:
  above the words on phones, beside them on wide screens.
*/
export function Contact() {
  return (
    <section
      id="contact"
      aria-labelledby="contact-title"
      className="contact relative isolate mt-24 flex flex-col justify-end overflow-hidden lg:mt-32"
    >
      <FigureSlot kind="contact" className="absolute inset-0" />
      <div
        data-figure-spot
        aria-hidden="true"
        className="figure-slot no-print pointer-events-none mt-12 h-[32svh] lg:absolute lg:inset-y-0 lg:right-[max(var(--gutter),calc(50%-700px+var(--gutter)))] lg:mt-0 lg:h-auto lg:w-[min(42%,36rem)]"
      />
      <div className="pointer-events-none relative z-10 mx-auto w-full max-w-[1400px] px-[var(--gutter)] pt-6 pb-14 lg:pb-20">
        <div data-reveal className="*:pointer-events-auto *:w-fit">
          <h2 id="contact-title" className="type-h1">
            Contact
          </h2>
          <p className="text-muted mt-4 max-w-[52ch]">{profile.openTo}</p>

          <a
            href={`mailto:${profile.links.email}`}
            className="font-display hover:text-accent mt-8 block max-w-full text-[clamp(1rem,min(5.7vw,0.6rem+2.6vw),3rem)] leading-tight font-extrabold tracking-tight break-all [font-stretch:110%] transition-colors"
          >
            {profile.links.email}
          </a>

          <ul className="mt-8 flex max-w-full flex-wrap gap-3">
            <li>
              <CopyEmail email={profile.links.email} />
            </li>
            <li>
              <a
                className="btn btn-ghost bg-bg"
                href={profile.links.linkedin}
                target="_blank"
                rel="noreferrer"
              >
                LinkedIn
              </a>
            </li>
            <li>
              <a
                className="btn btn-ghost bg-bg"
                href={profile.links.github}
                target="_blank"
                rel="noreferrer"
              >
                GitHub
              </a>
            </li>
            {profile.links.cv && (
              <li>
                <a className="btn btn-ghost bg-bg" href={profile.links.cv} download>
                  CV
                </a>
              </li>
            )}
          </ul>
        </div>
      </div>
    </section>
  );
}
