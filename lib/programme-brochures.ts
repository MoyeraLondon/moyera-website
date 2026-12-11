import records from "../content/programme-brochures.json";

export const PROGRAMME_BROCHURE_HREFS: Readonly<Record<string, string>> =
  Object.fromEntries(
    Object.entries(records).map(([id, record]) => [id, record.url])
  );
