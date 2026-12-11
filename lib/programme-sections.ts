export const PROGRAMME_PAGE_PATH = "/what-we-do";
export const PROGRAMME_SECTION_IDS: Readonly<Record<string, string>> = {
  "digital-leadership": "digital-project-product-ai-leadership",
  "workflow-pilot": "digital-workflow-pilot",
  "leadership-lab": "project-implementation-change-adoption",
  "ai-governance-review": "ai-governance-readiness-review",
};

export function programmeSectionId(id: string): string {
  return PROGRAMME_SECTION_IDS[id] ?? id;
}

export function programmeSectionHref(id: string): string {
  return `${PROGRAMME_PAGE_PATH}#${encodeURIComponent(programmeSectionId(id))}`;
}
