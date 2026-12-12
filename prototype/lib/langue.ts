export const LANGUES = ["fr", "en"] as const;
export type Langue = (typeof LANGUES)[number];
export const estLangue = (x: string): x is Langue => (LANGUES as readonly string[]).includes(x);
