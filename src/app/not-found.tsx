import type { Metadata } from "next";

export const metadata: Metadata = { title: "Page not found, Rolf Genree Garces", robots: { index: false } };

export default function NotFound() {
  return (
    <main>
      <div className="stage" aria-hidden="true"><div className="still" style={{ backgroundImage: "url(/stills/ridge.webp)" }} /><div className="scrim" /></div>
      <section>
        <div className="col hero panel">
          <h1>Off the map.</h1>
          <p className="standfirst">There’s no page at this address.</p>
          <p className="links"><a href="/">Return to the ridge</a></p>
        </div>
      </section>
    </main>
  );
}
