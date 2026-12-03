export type Lang = "sr" | "en";
/** Auto: municipalities, then settlements and 1 km cells as you zoom in. */
export type View = "auto" | "mun" | "lights";
export type Scale = "log" | "linear" | "diverging";
export type Domain = [number, number];
/** Map layers: municipalities, settlements ("dis") and 1 km grid cells ("city"). */
export type Kind = "mun" | "dis" | "city";

export interface Lens {
  id: string;
  group: "people" | "households" | "housing" | "farming" | "economy" | "land" | "history";
  unit: string;
  scale: Scale;
  decimals: number;
  level: "sec" | "mun" | "dem";
  year: number;
  sources: string[];
  /** Serbia's value */
  national: number | null;
  domain: Record<Kind, Domain>;
  coverage: Record<Kind, number>;
}

export interface Source {
  id: string;
  url: string;
  page: string;
  retrieved: string;
  bytes: number;
  sha256: string;
  license: string;
  publisher: string;
  title_sr: string;
  title_en: string;
}

export interface Meta {
  generated: string;
  city: { count: number };
  districts: { count: number; municipalities: number };
  census: { people: number; gridPeople: number; gridWithheldCells: number; municipalities: number };
  totals: { population: number; municipalities: number; settlements: number };
  ghosts: number;
  lenses: Lens[];
  sources: Source[];
  /** population pyramids: Serbia's 36 counts (18 age groups of men, then of women); municipalities in data/pyramid/{prefix}.json */
  pyramid: { year: number; ages: string[]; country: number[]; municipalities: number };
}

/** [code, name, region or municipality, lon, lat, minx, miny, maxx, maxy, population 2022] */
export type PlaceRow = [string, string, string, number, number, number, number, number, number, number | null];

export interface Place {
  code: string;
  name: string;
  /** region code for municipalities, municipality code for settlements */
  region: string;
  lon: number;
  lat: number;
  bbox: [number, number, number, number];
  pop: number | null;
  keys: string[];
  /** set for settlements: their municipality */
  parent?: string;
}

export interface PlacesFile {
  regions: Record<string, string>;
  places: PlaceRow[];
  settlements: PlaceRow[];
}

export type Props = Record<string, string | number | null>;

export interface Selection {
  kind: Kind;
  /** municipality code (5 digits), settlement key (11) or 1 km cell id */
  key: string;
}
