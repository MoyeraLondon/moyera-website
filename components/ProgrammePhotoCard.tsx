import { Draft21ProgrammeCard } from "./Draft21Ui";
import type { Programme } from "./FlagshipProgrammeDetails";

// Keep the public card's lightweight prop shape for existing callers. The shared
// draft card renders only these fields; detail renderers still require the full
// CMS offer, including challenge and benefits.
type PhotoProgramme = Pick<Programme, "id" | "title" | "duration" | "promise" | "image" | "focal">;

export function ProgrammePhotoCard({ programme }: { programme: PhotoProgramme }) {
  return <Draft21ProgrammeCard programme={programme} />;
}
