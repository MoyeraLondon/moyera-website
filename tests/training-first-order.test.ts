import { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { ConsultingHomePage, ConsultingServicesPage } from "../components/ConsultingPages";
import { FlagshipProgrammeDetails, ProgrammeJumpNav, type Programme } from "../components/FlagshipProgrammeDetails";
import { ProgrammePhotoCard } from "../components/ProgrammePhotoCard";
import { getContent } from "../lib/content";
import programmes from "../content/flagship-programmes.json";
import baseline from "./fixtures/training-first-content-baseline.json";

function instances(node: ReactNode, type: unknown): ReactElement<Record<string, unknown>>[] {
  return Children.toArray(node).flatMap(child => {
    if (!isValidElement<Record<string, unknown>>(child)) return [];
    return [
      ...(child.type === type ? [child] : []),
      ...instances(child.props.children as ReactNode, type),
    ];
  });
}

const programmeOrder = ["digital-leadership", "workflow-pilot", "leadership-lab", "ai-governance-review"];
const serviceOrder = ["training-development", "digital-transformation", "ai-strategy-governance"];

describe("training-first order changes preserve complete content records", () => {
  it("shares complete editable programme records and their order across home cards, navigation and details", async () => {
    const data = await getContent();
    const homeRecords = instances(ConsultingHomePage({ data }), ProgrammePhotoCard)
      .map(card => card.props.programme as Programme);
    const services = ConsultingServicesPage({ data });
    const detail = instances(services, FlagshipProgrammeDetails);
    const nav = instances(services, ProgrammeJumpNav);
    expect(detail).toHaveLength(1);
    expect(nav).toHaveLength(1);
    const records = detail[0].props.programmes as readonly Programme[];
    expect(records).toEqual(programmes);
    expect(homeRecords).toEqual(programmes);
    expect(records.map(record => record.id)).toEqual(programmeOrder);
    expect(homeRecords.map(record => record.id)).toEqual(programmeOrder);
    expect(nav[0].props.programmes).toBe(records);
    expect(new Set(records.map(record => record.id)).size).toBe(4);
    for (const record of records) {
      expect(Object.keys(record).sort()).toEqual(["benefits", "challenge", "duration", "focal", "id", "image", "promise", "title"]);
      for (const field of [record.id, record.title, record.duration, record.promise, record.image, record.focal, record.challenge]) expect(field.trim()).not.toBe("");
      expect(record.benefits.length).toBeGreaterThan(0);
      expect(record.benefits.every(item => item.trim().length > 0)).toBe(true);
    }
  });

});
