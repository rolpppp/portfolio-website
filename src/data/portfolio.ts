// Every fact on the site lives here. Source: public resume, plus the UP Tacloban
// and APRU announcements for Project AiGRI.

export const person = {
  name: "Rolf Genree L. Garces",
  role: "Full-stack software engineer working in backend systems and applied AI.",
  location: "Hilongos, Leyte, Philippines",
  email: "rolfgarces@gmail.com",
  github: "https://github.com/rolpppp",
  linkedin: "https://www.linkedin.com/in/rolf-genree-garces-6643552b2",
  resume: "/Rolf-Garces-Resume.pdf",
};

export type Job = {
  title: string; company: string; about: string; dates: string; mode: string;
  lead: string; ledger: [string, string][]; stack: string;
};

export const jobs: Job[] = [
  {
    title: "Full-Stack Developer & Automation Engineer",
    company: "HNA Properties",
    about: "US real-estate investment and property management",
    dates: "Nov 2026 – present", mode: "Remote",
    lead: "Took over all in-house development, then shipped the lead platform and the leasing CRM the team now works in.",
    ledger: [
      ["9,000+", "property leads scored and enriched with public data"],
      ["5.3 → 0.7 s", "sign-in, with an offline-first cache"],
      ["28 ms", "query for priority leads, replacing an 11 MB initial load"],
      ["378", "automated tests on the core calculations"],
    ],
    stack: "React, TypeScript, Supabase, Postgres, IndexedDB, n8n",
  },
  {
    title: "Full-Stack Engineer",
    company: "SPEC Business Solutions",
    about: "Accounting and payroll for Australian small businesses",
    dates: "Aug – Oct 2026", mode: "Remote",
    lead: "Built a multi-tenant payroll platform from written spec to private preview.",
    ledger: [
      ["<3 weeks", "from spec to private preview"],
      ["1,234", "automated tests across 25 screens"],
      ["720", "official samples checked before a person approves a tax-rate update"],
      ["3 days", "to ship contractor payroll, with duplicate payouts prevented"],
    ],
    stack: "Next.js, TypeScript, PostgreSQL, Supabase, Claude API, Wise, Xero",
  },
  {
    title: "Software Developer Intern",
    company: "MYT SoftDev Solutions",
    about: "Ticketing, ERP and insurance systems",
    dates: "May – Jul 2026", mode: "Hybrid",
    lead: "Kept three production systems running, and made the slow parts fast.",
    ledger: [
      ["1 min → <1 s", "core query on a 30 GB database"],
      ["16+", "similar slow queries optimized"],
      ["0", "downtime while restoring hidden account records"],
    ],
    stack: "React, TypeScript, PHP, MySQL",
  },
];

export const aigri = {
  name: "Project AiGRI",
  result: "Honorable Mention and top 6, APRU Tech Policy Hackathon 2025",
  problem: "A faster way for farmers to document crop damage and receive insurance aid.",
  approach:
    "AiGRI labels every pixel of a drone image healthy or damaged, then measures the damage against the lot area as evidence for the claim.",
  team: "Built with Angela Denise Almazan, Desirre Bless Barbosa, Norman Enrico Eulin and Honey Joy Mora.",
  link: "https://www.uptacloban.edu.ph/up-tacloban-students-place-in-the-top-6-of-asia-pacific-tech-policy-hackathon/",
};

export const waterback = {
  name: "PIA WaterBack",
  result: "Champion, rSCENE 2026",
  text: "A decision-support tool for local governments that predicts water service disruptions before they happen.",
};

export const systems = [
  {
    name: "Salin", about: "Budgeting app for Filipino students",
    text: "Type an expense in plain language and the Gemini API turns it into a structured transaction. The mobile beta reached 30+ students, and the web app shipped in 6 days with 346 pgTAP and 584 Playwright tests.",
    stack: "Flutter, Next.js 16, Node.js, Supabase, Gemini API",
  },
  {
    name: "GLIMS", about: "Laboratory items management",
    text: "Led a 7-person team as project and backend lead, and fixed a race condition that affected borrow IDs.",
    stack: "Java, Swing, MySQL, JDBC, Maven",
  },
];

export const thesis = {
  name: "SeaBed-Net",
  status: "Undergraduate thesis, in progress",
  text: "A hybrid CNN and vision transformer that segments deep-sea organisms, reading each image in three color spaces: RGB, HSV and CIELAB.",
  dataset: "I built its dataset, JODD-Seg, with the Segment Anything Model.",
  stack: "PyTorch, Python, OpenCV, Segment Anything",
};

export const skills = [
  { group: "Languages", items: "TypeScript, JavaScript, Python, SQL, PHP, Java, Dart" },
  { group: "Web and backend", items: "Next.js, React, Node.js, Express, FastAPI, Laravel, CodeIgniter, Flutter" },
  { group: "Data and automation", items: "PostgreSQL, Supabase, MySQL, IndexedDB, n8n" },
  { group: "AI and ML", items: "Claude API, Claude Code, Gemini API, PyTorch, OpenCV, Ollama, Hugging Face" },
  { group: "Testing and DevOps", items: "Vitest, Playwright, pgTAP, pytest, JUnit, GitHub Actions, Docker, Vercel, AWS" },
];

export const credentials = [
  { name: "BS Computer Science", detail: "University of the Philippines Tacloban, expected July 2027" },
  { name: "DOST-SEI Scholar", detail: "National scholarship" },
  { name: "TOPCIT Level 3", detail: "Certification" },
  { name: "DataCamp Data Engineer Associate", detail: "Certification" },
  { name: "Vice President, UP Interactive Society", detail: "Also a DEVCON Campus Ambassador" },
];

// The elevation index. +420 m, 0 and −120 m are the story's scale.
export const stops = [
  { id: "ridge", label: "Ridge", alt: "+420" },
  { id: "experience", label: "Experience", alt: "+360" },
  { id: "aigri", label: "Farmland", alt: "+130" },
  { id: "town", label: "Town", alt: "+20" },
  { id: "horizon", label: "Horizon", alt: "0" },
  { id: "thesis", label: "Seabed", alt: "−120" },
  { id: "contact", label: "Contact", alt: "" },
];
