import type { Service } from "./content";

export interface ServiceScopePhoto {
  readonly src: string;
  readonly alt: string;
  readonly variant: "training" | "digital" | "ai" | "technology";
}

export const SERVICE_SCOPE_PHOTOS: Readonly<
  Partial<Record<string, ServiceScopePhoto>>
> = {
  "training-development": {
    src: "/manus-storage/pexels-yankrukov-7794078_fae072cc.webp",
    alt: "Man leading a flipchart workshop with participants seated at a table.",
    variant: "training",
  },
  "digital-transformation": {
    src: "/manus-storage/pexels-yankrukov-7794078_fae072cc.webp",
    alt: "Facilitator writing on a flipchart as colleagues watch from a meeting table.",
    variant: "digital",
  },
  "ai-strategy-governance": {
    src: "/manus-storage/pexels-theo-decker-5955023_2be6b62a.webp",
    alt: "Two colleagues reviewing a tablet and papers.",
    variant: "ai",
  },
};

export function getServiceScopePhoto(
  service: Pick<Service, "arm" | "slug">
): ServiceScopePhoto | undefined {
  if (
    service.arm !== "london" ||
    !Object.hasOwn(SERVICE_SCOPE_PHOTOS, service.slug)
  ) {
    return undefined;
  }
  return SERVICE_SCOPE_PHOTOS[service.slug];
}
