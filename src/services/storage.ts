import Taro from "@tarojs/taro";
import { nanoid } from "nanoid/non-secure";
import type { Dish, Drink, HistoryItem, Settings } from "../types";

const STORAGE_KEYS = {
  dishes: "dishes",
  history: "history",
  settings: "settings",
  drinks: "drinks",
  extraRegions: "extraRegions",
  extraBrands: "extraBrands",
  regionBlacklist: "regionBlacklist",
  brandBlacklist: "brandBlacklist",
  selection: "currentSelection"
};

const defaultSettings: Settings = {
  avoidRecentDays: 0
};

const blockedTestRegions = new Set(["测试区域", "测试区域2"]);

export interface CurrentSelection {
  dishes: Array<Dish & { qty: number }>;
  drinks: Array<Drink & { qty: number }>;
}

const seedDishes: Dish[] = [
  {
    id: nanoid(),
    name: "番茄牛腩饭",
    region: "协和",
    image: ""
  },
  {
    id: nanoid(),
    name: "炭烤鸡胸沙拉",
    region: "协和",
    image: ""
  },
  {
    id: nanoid(),
    name: "招牌猪软骨拉面",
    region: "师大",
    image: ""
  }
];

const seedDrinks: Drink[] = [
  {
    id: nanoid(),
    name: "芋圆奶茶",
    image: "",
    brand: "古茗"
  },
  {
    id: nanoid(),
    name: "椰椰拿铁",
    image: "",
    brand: "霸王茶姬"
  }
];

export const defaultRegions = ["协和", "师大", "师大西门", "校外"];
export const defaultBrands = ["古茗", "霸王茶姬", "茶姑", "蜜雪冰城", "一点点", "陈文鼎"];

function toArray<T>(value: unknown): T[] | null {
  return Array.isArray(value) ? value : null;
}

async function readStorage<T>(key: string): Promise<T | null> {
  try {
    const res = await Taro.getStorage<T>({ key });
    if (res?.data !== undefined && res?.data !== null) {
      return res.data;
    }
  } catch (error) {
    try {
      const syncRes = Taro.getStorageSync<T>(key);
      if (syncRes !== undefined && syncRes !== null) {
        return syncRes;
      }
    } catch (syncError) {
      console.warn("readStorage fallback failed", key, syncError);
    }
  }
  return null;
}

async function writeStorage<T>(key: string, value: T) {
  try {
    await Taro.setStorage({ key, data: value });
  } catch (error) {
    try {
      Taro.setStorageSync(key, value);
    } catch (syncError) {
      console.warn("writeStorage failed", key, syncError);
    }
  }
}

export async function getDishes(): Promise<Dish[]> {
  const cached = toArray(await readStorage<Dish[] | unknown>(STORAGE_KEYS.dishes));
  if (cached?.length) return cached;
  await writeStorage(STORAGE_KEYS.dishes, seedDishes);
  return seedDishes;
}

export async function saveDishes(dishes: Dish[]) {
  await writeStorage(STORAGE_KEYS.dishes, dishes);
}

export async function upsertDish(input: Dish): Promise<Dish[]> {
  const dishes = await getDishes();
  const idx = dishes.findIndex((d) => d.id === input.id);
  const next = idx >= 0 ? [...dishes.slice(0, idx), input, ...dishes.slice(idx + 1)] : [...dishes, input];
  await saveDishes(next);
  return next;
}

export async function deleteDish(id: string): Promise<Dish[]> {
  const dishes = await getDishes();
  const next = dishes.filter((d) => d.id !== id);
  await saveDishes(next);
  return next;
}

export async function getDrinks(): Promise<Drink[]> {
  const cached = toArray(await readStorage<Drink[] | unknown>(STORAGE_KEYS.drinks));
  const normalized = cached?.length ? cached.map((d) => ({ brand: "", ...d })) : null;
  if (normalized) return normalized;
  await writeStorage(STORAGE_KEYS.drinks, seedDrinks);
  return seedDrinks;
}

export async function saveDrinks(drinks: Drink[]) {
  await writeStorage(STORAGE_KEYS.drinks, drinks);
}

export async function upsertDrink(input: Drink): Promise<Drink[]> {
  const drinks = await getDrinks();
  const idx = drinks.findIndex((d) => d.id === input.id);
  const next = idx >= 0 ? [...drinks.slice(0, idx), input, ...drinks.slice(idx + 1)] : [...drinks, input];
  await saveDrinks(next);
  return next;
}

export async function deleteDrink(id: string): Promise<Drink[]> {
  const drinks = await getDrinks();
  const next = drinks.filter((d) => d.id !== id);
  await saveDrinks(next);
  return next;
}

async function getBlacklist(key: string): Promise<string[]> {
  const list = toArray(await readStorage<string[] | unknown>(key));
  return list?.filter(Boolean) ?? [];
}

export async function getRegionBlacklist(): Promise<string[]> {
  return getBlacklist(STORAGE_KEYS.regionBlacklist);
}

export async function getBrandBlacklist(): Promise<string[]> {
  return getBlacklist(STORAGE_KEYS.brandBlacklist);
}

export async function getHistory(): Promise<HistoryItem[]> {
  const cached = toArray(await readStorage<HistoryItem[] | unknown>(STORAGE_KEYS.history));
  if (!cached) return [];
  const normalized = cached.map((item) => {
    const itemId = item.itemId || item.dishId || "";
    const type = item.type || "dish";
    return { ...item, itemId, type };
  });
  return normalized.sort((a, b) => b.timestamp - a.timestamp);
}

export async function addHistory(item: Omit<HistoryItem, "id" | "timestamp">) {
  const history = await getHistory();
  const itemId = item.itemId || item.dishId || "";
  const next: HistoryItem = { id: nanoid(), timestamp: Date.now(), ...item, itemId, type: item.type || "dish" };
  await writeStorage(STORAGE_KEYS.history, [next, ...history]);
  return next;
}

export async function deleteHistoryItem(id: string) {
  const history = await getHistory();
  const next = history.filter((item) => item.id !== id);
  await writeStorage(STORAGE_KEYS.history, next);
  return next;
}

export async function getSettings(): Promise<Settings> {
  const cached = await readStorage<Settings>(STORAGE_KEYS.settings);
  if (cached) return cached;
  await writeStorage(STORAGE_KEYS.settings, defaultSettings);
  return defaultSettings;
}

export async function saveSettings(settings: Settings) {
  await writeStorage(STORAGE_KEYS.settings, settings);
}

async function getExtraList(key: string): Promise<string[]> {
  const cached = toArray(await readStorage<string[] | unknown>(key));
  return cached?.filter(Boolean) ?? [];
}

export async function getExtraRegions(): Promise<string[]> {
  const [list, blacklist] = await Promise.all([getExtraList(STORAGE_KEYS.extraRegions), getRegionBlacklist()]);
  const blocked = new Set([...blockedTestRegions, ...blacklist]);
  return list.filter((item) => !blocked.has(item));
}

export async function getExtraBrands(): Promise<string[]> {
  const [list, blacklist] = await Promise.all([getExtraList(STORAGE_KEYS.extraBrands), getBrandBlacklist()]);
  const blocked = new Set(blacklist);
  return list.filter((item) => !blocked.has(item));
}

export async function addExtraRegion(name: string) {
  const trimmed = name.trim();
  if (!trimmed || blockedTestRegions.has(trimmed)) return;
  const list = await getExtraRegions();
  if (!list.includes(trimmed)) {
    await writeStorage(STORAGE_KEYS.extraRegions, [...list, trimmed]);
  }
}

export async function removeExtraRegion(name: string) {
  const list = await getExtraList(STORAGE_KEYS.extraRegions);
  const next = list.filter((item) => item !== name);
  await writeStorage(STORAGE_KEYS.extraRegions, next);
}

export async function addExtraBrand(name: string) {
  const trimmed = name.trim();
  if (!trimmed) return;
  const list = await getExtraBrands();
  if (!list.includes(trimmed)) {
    await writeStorage(STORAGE_KEYS.extraBrands, [...list, trimmed]);
  }
}

export async function removeExtraBrand(name: string) {
  const list = await getExtraList(STORAGE_KEYS.extraBrands);
  const next = list.filter((item) => item !== name);
  await writeStorage(STORAGE_KEYS.extraBrands, next);
}

export async function deleteRegionOption(name: string) {
  const trimmed = name.trim();
  if (!trimmed) return;
  const blacklist = await getRegionBlacklist();
  if (!blacklist.includes(trimmed)) {
    await writeStorage(STORAGE_KEYS.regionBlacklist, [...blacklist, trimmed]);
  }
  await removeExtraRegion(trimmed);
}

export async function deleteBrandOption(name: string) {
  const trimmed = name.trim();
  if (!trimmed) return;
  const blacklist = await getBrandBlacklist();
  if (!blacklist.includes(trimmed)) {
    await writeStorage(STORAGE_KEYS.brandBlacklist, [...blacklist, trimmed]);
  }
  await removeExtraBrand(trimmed);
}

export function addItemToSelection(selection: CurrentSelection, dish?: Dish, drink?: Drink) {
  const next: CurrentSelection = {
    dishes: [...(selection.dishes || [])],
    drinks: [...(selection.drinks || [])]
  };
  if (dish) {
    const idx = next.dishes.findIndex((d) => d.id === dish.id);
    if (idx >= 0) next.dishes[idx] = { ...next.dishes[idx], qty: next.dishes[idx].qty + 1 };
    else next.dishes.push({ ...dish, qty: 1 });
  }
  if (drink) {
    const idx = next.drinks.findIndex((d) => d.id === drink.id);
    if (idx >= 0) next.drinks[idx] = { ...next.drinks[idx], qty: next.drinks[idx].qty + 1 };
    else next.drinks.push({ ...drink, qty: 1 });
  }
  return next;
}

export function removeItemFromSelection(selection: CurrentSelection, type: "dish" | "drink", id: string) {
  const next: CurrentSelection = {
    dishes: [...(selection.dishes || [])],
    drinks: [...(selection.drinks || [])]
  };
  if (type === "dish") {
    const idx = next.dishes.findIndex((d) => d.id === id);
    if (idx >= 0) {
      const item = next.dishes[idx];
      if (item.qty > 1) next.dishes[idx] = { ...item, qty: item.qty - 1 };
      else next.dishes.splice(idx, 1);
    }
  } else {
    const idx = next.drinks.findIndex((d) => d.id === id);
    if (idx >= 0) {
      const item = next.drinks[idx];
      if (item.qty > 1) next.drinks[idx] = { ...item, qty: item.qty - 1 };
      else next.drinks.splice(idx, 1);
    }
  }
  return next;
}

export async function getSelection(): Promise<CurrentSelection> {
  const cached = await readStorage<CurrentSelection>(STORAGE_KEYS.selection);
  return cached || { dishes: [], drinks: [] };
}

export async function saveSelection(selection: CurrentSelection) {
  await writeStorage(STORAGE_KEYS.selection, selection);
  return selection;
}

export async function clearSelection() {
  await writeStorage(STORAGE_KEYS.selection, { dishes: [], drinks: [] });
}
