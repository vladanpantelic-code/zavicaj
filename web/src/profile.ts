import { scaleT } from "./scale";
import type { Kind, Lens, Props } from "./types";

/** Indicator groups in display order: the selector's sections and the profile's headings. */
export const GROUP_ORDER: readonly Lens["group"][] = ["people", "households", "housing", "farming", "economy", "land", "history"];

export function groupLenses(lenses: Lens[]): { group: Lens["group"]; lenses: Lens[] }[] {
  return GROUP_ORDER.map((group) => ({ group, lenses: lenses.filter((l) => l.group === group) })).filter((g) => g.lenses.length);
}

export interface ProfileRow {
  lens: Lens;
  value: number | null;
  /** the place on the indicator's scale, 0..1 (null for Serbia or no data) */
  dot: number | null;
  /** Serbia on the same scale */
  tick: number | null;
  /** this indicator's group has not loaded yet for the place */
  pending: boolean;
}

/** One row per indicator for a place (props) or for Serbia (props null), on that layer's domain. */
export function profileRows(lenses: Lens[], props: Props | null, kind: Kind): ProfileRow[] {
  return lenses.map((lens) => {
    const raw = props ? props[lens.id] : lens.national;
    const value = typeof raw === "number" && Number.isFinite(raw) ? raw : null;
    return {
      lens, value,
      dot: props ? scaleT(value, lens, lens.domain[kind]) : null,
      tick: scaleT(lens.national, lens, lens.domain[kind]),
      pending: props !== null && !(lens.id in props),
    };
  });
}
