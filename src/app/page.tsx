import type { Metadata } from "next";
import { CanvasShell } from "@/components/canvas/CanvasShell";
import { ElevationNav } from "@/components/ui/ElevationNav";
import { FieldDemo } from "@/components/ui/FieldDemo";
import { TownDemo } from "@/components/ui/TownDemo";
import { MaskToggles } from "@/components/ui/MaskToggles";
import { SmoothScroll } from "@/components/ui/SmoothScroll";
import { asset } from "@/lib/asset";
import { structured } from "@/data/structured";
import { aigri, credentials, jobs, person, skills, systems, thesis, waterback } from "@/data/portfolio";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const resume = asset("Rolf-Garces-Resume.pdf");

function Ledger({ rows }: { rows: readonly (readonly [string, string])[] }) {
  return <dl className="ledger">{rows.map(([k, v]) => <div key={k + v}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
}

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structured).replace(/</g, "\\u003c") }} />
      <a className="skip" href="#experience">Skip to experience</a>
      <CanvasShell />
      <SmoothScroll />
      <ElevationNav />
      <main>
        <section id="ridge">
          <div className="col hero panel">
            <h1>Rolf Genree <br />L. Garces</h1>
            <p className="standfirst">{person.role}</p>
            <p className="links"><a href={resume}>Resume</a><a href={person.github}>GitHub</a><a href={`mailto:${person.email}`}>{person.email}</a></p>
          </div>
        </section>

        <section id="experience">
          <div className="col">
            <h2>Experience</h2>
            {jobs.map((j) => (
              <article className="job panel" key={j.company}>
                <p className="mono">{j.dates}, {j.mode.toLowerCase()}</p>
                <h3>{j.company}</h3>
                <p className="title">{j.title}</p>
                <p className="body">{j.lead}</p>
                <Ledger rows={j.ledger} />
                <p className="mono dim">{j.stack}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="aigri">
          <div className="col panel intro">
            <h2>{aigri.name}</h2>
            <p className="title">{aigri.result}</p>
            <p className="standfirst">{aigri.problem}</p>
            <p className="body">{aigri.approach}</p>
            <p className="body dim">{aigri.team}</p>
            <p className="links"><a href={aigri.link}>Read the UP Tacloban story</a></p>
          </div>
          <div className="col panel try"><FieldDemo /></div>
        </section>

        <section id="town">
          <div className="col">
            <div className="panel">
              <h2>{waterback.name}</h2>
              <p className="title">{waterback.result}</p>
              <p className="standfirst">{waterback.text}</p>
            </div>
            <div className="panel try"><TownDemo /></div>
            {systems.map((s) => (
              <article className="job panel" key={s.name}>
                <h3>{s.name}</h3>
                <p className="title">{s.about}</p>
                <p className="body">{s.text}</p>
                <p className="mono dim">{s.stack}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="horizon">
          <div className="col panel">
            <h2>From Hilongos, working with teams in the US and Australia.</h2>
            <dl className="creds">{credentials.map((c) => <div key={c.name}><dt>{c.name}</dt><dd>{c.detail}</dd></div>)}</dl>
          </div>
        </section>

        <section id="waterline" aria-hidden="true" />

        <section id="thesis">
          <div className="col">
            <div className="panel">
              <h2>{thesis.name}</h2>
              <p className="title">{thesis.status}</p>
              <p className="standfirst">{thesis.text}</p>
              <p className="body">{thesis.dataset}</p>
            </div>
            <div className="panel try">
              <MaskToggles />
            </div>
          </div>
          <div className="col stack panel">
            <h3>Working stack</h3>
            <dl className="creds">{skills.map((s) => <div key={s.group}><dt>{s.group}</dt><dd>{s.items}</dd></div>)}</dl>
          </div>
        </section>

        <section id="contact">
          <div className="col panel">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="portrait" src={asset("rolf-garces-portrait.webp")} width={640} height={800} loading="lazy" alt="Rolf Genree L. Garces, smiling, in a dark suit and open white collar" />
            <h2><a href={`mailto:${person.email}`}>{person.email}</a></h2>
            <p className="body">{person.location}. Open to remote work.</p>
            <p className="links"><a href={resume}>Resume</a><a href={person.linkedin}>LinkedIn</a><a href={person.github}>GitHub</a><a href="#ridge">Return to the ridge</a></p>
          </div>
        </section>
      </main>
    </>
  );
}
