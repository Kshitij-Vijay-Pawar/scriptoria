export interface ProjectStarterTemplate {
  id: "feature_3_act" | "short_film" | "tv_pilot" | "blank";
  name: string;
  description: string;
  targetPages: number;
  acts: Array<{
    title: string;
    scenes: Array<{ heading: string; synopsis: string }>;
  }>;
}

export const PROJECT_STARTER_TEMPLATES: ProjectStarterTemplate[] = [
  {
    id: "feature_3_act",
    name: "Feature Film — 3-Act",
    description:
      "Classic 110-page three-act structure with Setup, Confrontation, Midpoint, and Resolution beats.",
    targetPages: 110,
    acts: [
      {
        title: "Act I — Setup",
        scenes: [
          {
            heading: "INT. OPENING IMAGE - DAY",
            synopsis: "Establish the protagonist's ordinary world and flaw.",
          },
          {
            heading: "EXT. INCITING INCIDENT - NIGHT",
            synopsis: "An irreversible event disrupts the status quo.",
          },
        ],
      },
      {
        title: "Act II — Confrontation",
        scenes: [
          {
            heading: "INT. MIDPOINT TURN - DAY",
            synopsis: "Stakes double; a hidden truth recontextualizes the goal.",
          },
          {
            heading: "EXT. ALL IS LOST - NIGHT",
            synopsis: "The protagonist suffers their lowest defeat.",
          },
        ],
      },
      {
        title: "Act III — Resolution",
        scenes: [
          {
            heading: "INT. CLIMAX - NIGHT",
            synopsis: "Final confrontation testing the protagonist's arc.",
          },
          {
            heading: "EXT. FINAL IMAGE - DAWN",
            synopsis: "Visual mirror of the opening image showing transformation.",
          },
        ],
      },
    ],
  },
  {
    id: "short_film",
    name: "Short Film",
    description:
      "Tight 10–15 page dramatic arc built around a single turning point.",
    targetPages: 12,
    acts: [
      {
        title: "Short Film Arc",
        scenes: [
          {
            heading: "INT. OPENING HOOK - DAY",
            synopsis: "Drop immediately into the central tension.",
          },
          {
            heading: "INT. ESCALATION - DAY",
            synopsis: "Complicate the protagonist's choice.",
          },
          {
            heading: "EXT. RESOLUTION - DUSK",
            synopsis: "Deliver the emotional or thematic payoff.",
          },
        ],
      },
    ],
  },
  {
    id: "tv_pilot",
    name: "TV Pilot / Episode",
    description:
      "Teaser + 4-Act + Tag structure designed for serialized television.",
    targetPages: 55,
    acts: [
      {
        title: "Teaser",
        scenes: [
          {
            heading: "EXT. COLD OPEN - NIGHT",
            synopsis: "Hook the audience with the episode's central mystery.",
          },
        ],
      },
      {
        title: "Act I",
        scenes: [
          {
            heading: "INT. SERIES ENGINE - DAY",
            synopsis: "Introduce the ensemble and weekly/seasonal stakes.",
          },
        ],
      },
      {
        title: "Act IV & Tag",
        scenes: [
          {
            heading: "INT. CLIFFHANGER TAG - NIGHT",
            synopsis: "Resolve the episode beat while opening the next question.",
          },
        ],
      },
    ],
  },
  {
    id: "blank",
    name: "Blank Script",
    description: "Start with a clean, distraction-free archival paper sheet.",
    targetPages: 90,
    acts: [
      {
        title: "Act I",
        scenes: [
          {
            heading: "INT. UNTITLED - DAY",
            synopsis: "",
          },
        ],
      },
    ],
  },
];
