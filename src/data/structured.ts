import { person, thesis } from "./portfolio";

// Tells search engines who this site is about. Facts only, matching the page.
const site = "https://rolf-garces.tech";
export const structured = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebSite", "@id": `${site}/#website`, url: `${site}/`, name: "Rolf Genree Garces", alternateName: ["Rolf Garces", "rolf-garces.tech"], inLanguage: "en" },
    {
      "@type": "ProfilePage", "@id": `${site}/#page`, url: `${site}/`, name: "Rolf Genree Garces, full-stack software engineer", isPartOf: { "@id": `${site}/#website` }, dateModified: "2026-12-29",
      primaryImageOfPage: { "@type": "ImageObject", url: `${site}/rolf-garces.jpg`, width: 941, height: 941 },
      mainEntity: {
        "@type": "Person", "@id": `${site}/#person`, name: "Rolf Genree Garces", alternateName: [person.name, "Rolf Garces"],
        url: `${site}/`, image: `${site}/rolf-garces.jpg`, email: `mailto:${person.email}`, jobTitle: "Full-stack software engineer",
        description: "Full-stack software engineer working in backend systems and applied AI, and a computer science student at the University of the Philippines Tacloban.",
        affiliation: { "@type": "CollegeOrUniversity", name: "University of the Philippines Tacloban" },
        homeLocation: { "@type": "Place", name: "Hilongos, Leyte, Philippines" },
        award: ["Champion, rSCENE 2026 (PIA WaterBack)", "Honorable Mention, APRU Tech Policy Hackathon 2025 (Project AiGRI)", "DOST-SEI Scholar"],
        knowsAbout: ["Backend engineering", "Applied AI", "Computer vision", "TypeScript", "Python", "PostgreSQL", `${thesis.name}, deep-sea image segmentation`],
        sameAs: [person.github, person.linkedin],
      },
    },
  ],
};
