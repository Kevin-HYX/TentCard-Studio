import { getCopy, type Locale } from "@/config/copy";
import { defaultSpec, newCard, newProject, type CardSpec } from "./model";

export function createSampleProject(locale: Locale, spec?: CardSpec) {
  const copy = getCopy(locale);
  const secondary = getCopy(locale === "zh" ? "en" : "zh").guide.names;
  const project = newProject(copy.guide.sampleName, spec ?? { ...defaultSpec(), Name: copy.spec.defaultName });
  project.Cards = copy.guide.names.map((name, index) => {
    const card = newCard(name, index === 3 ? "" : secondary[index]);
    if (index === 4) card.VerticalAlignmentOverride = 0;
    return card;
  });
  return project;
}
