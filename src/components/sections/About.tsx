import { profile } from "@/content/profile";
import { Education } from "./Education";
import { Portrait } from "./Portrait";

/** Turns [phrase](#p-slug) into a link to that project. */
const withLinks = (text: string) =>
  text.split(/(\[[^\]]+\]\([^)]+\))/).map((part) => {
    const link = part.match(/^\[(.+)\]\((.+)\)$/);
    return link ? (
      <a key={part} href={link[2]} className="link">
        {link[1]}
      </a>
    ) : (
      part
    );
  });

/*
  The portrait (a duotone cut-out made by scripts/portrait.py, chosen
  21 Nov 2026) sits beside the text from lg up and above it on phones.
*/
export function About() {
  return (
    <section id="about" aria-labelledby="about-title" className="pt-28 lg:pt-36">
      <div data-reveal>
        <h2 id="about-title" data-field-clear className="type-h1 w-fit">
          About
        </h2>
      </div>

      <div
        data-reveal
        className="mt-10 flex flex-col gap-10 lg:flex-row-reverse lg:items-start lg:justify-end"
      >
        <div data-field-clear className="w-[min(70%,300px)] shrink-0 lg:w-[260px] xl:w-[340px]">
          <Portrait name={profile.name} />
        </div>
        <div data-field-clear className="flex max-w-[62ch] flex-col gap-5 text-lg leading-relaxed">
          {profile.about.map((p) => (
            <p key={p}>{withLinks(p)}</p>
          ))}
        </div>
      </div>

      <dl data-field-clear data-reveal className="mt-12 grid gap-x-10 gap-y-6 sm:grid-cols-2">
        <div>
          <dt className="type-label text-dim">Looking for</dt>
          <dd className="mt-2">{profile.openTo.replace(/^Looking for /, "").replace(/\.$/, "")}</dd>
        </div>
        <div>
          <dt className="type-label text-dim">Based in</dt>
          <dd className="mt-2">{profile.location}</dd>
        </div>
      </dl>

      <Education />
    </section>
  );
}
