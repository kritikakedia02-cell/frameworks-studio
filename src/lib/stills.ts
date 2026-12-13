import type { Project } from "./types";

/** Sample film stills (Unsplash License). A project without its own still gets one that suits its type. */
const BY_PROJECT: Record<string, string> = {
  "p-urban": "plants", "p-brew": "coffee", "p-nimbus": "fintech", "p-lumen": "serum", "p-kalaa": "jewellery", "p-greenfield": "stage", "p-harbour": "sea",
};
const BY_TYPE: Record<string, string> = { "Event coverage": "stage", "Music video": "stage", Documentary: "sea" };

export function stillFor(project: Pick<Project, "id" | "type">): string {
  return `/stills/${BY_PROJECT[project.id] ?? BY_TYPE[project.type] ?? "set"}.jpg`;
}
