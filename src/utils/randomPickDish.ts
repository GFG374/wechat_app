import dayjs from "dayjs";
import type { Dish, Drink, HistoryItem, Settings } from "../types";

export type PickMode = "all" | "dish" | "drink";

interface RandomResult {
  picked: (Dish & { kind: "dish" }) | (Drink & { kind: "drink" }) | null;
  reason?: string;
}

interface RandomOptions {
  mode: PickMode;
  region?: string;
  brand?: string;
}

export function randomPickDish(
  dishes: Dish[],
  drinks: Drink[],
  history: HistoryItem[],
  settings: Settings,
  options: RandomOptions
): RandomResult {
  const { mode, region, brand } = options;

  const avoidIds = new Set<string>();
  if (settings.avoidRecentDays > 0) {
    const start = dayjs().subtract(settings.avoidRecentDays, "day");
    history.forEach((item) => {
      if (dayjs(item.timestamp).isAfter(start)) {
        avoidIds.add(item.itemId || item.dishId || "");
      }
    });
  }

  const shouldFilterRegion = region && region !== "全部";
  const shouldFilterBrand = brand && brand !== "全部";

  const dishBase = (mode === "dish" || mode === "all"
    ? dishes
    : []
  ).filter((d) => {
    if (shouldFilterRegion && d.region !== region) return false;
    return true;
  });

  const drinkBase = (mode === "drink" || mode === "all"
    ? drinks
    : []
  ).filter((d) => {
    if (shouldFilterBrand && d.brand !== brand) return false;
    return true;
  });

  const dishPool = dishBase
    .filter((d) => !avoidIds.has(d.id))
    .map((d) => ({ ...d, kind: "dish" as const }));
  const drinkPool = drinkBase
    .filter((d) => !avoidIds.has(d.id))
    .map((d) => ({ ...d, kind: "drink" as const }));

  const combined = [...dishPool, ...drinkPool];
  if (combined.length === 0) {
    const relaxed: RandomResult["picked"][] = [];
    if (dishBase.length) relaxed.push(...dishBase.map((d) => ({ ...d, kind: "dish" as const })));
    if (drinkBase.length) relaxed.push(...drinkBase.map((d) => ({ ...d, kind: "drink" as const })));
    if (relaxed.length) {
      const picked = relaxed[Math.floor(Math.random() * relaxed.length)];
      return { picked, reason: "已放宽近期去重，为你任选" };
    }
    return { picked: null, reason: "还没有可抽取的内容" };
  }

  const picked = combined[Math.floor(Math.random() * combined.length)];
  return { picked };
}
