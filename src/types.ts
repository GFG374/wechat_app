export type PriceLevel = 1 | 2 | 3;

export type Region = "协和" | "师大" | string;
export type PickKind = "dish" | "drink" | "order";

export interface CartItemChoice {
  id: string;
  type: "dish" | "drink";
  name: string;
  region?: Region;
  brand?: string;
  image?: string;
  qty: number;
}

export interface Dish {
  id: string;
  name: string;
  region: Region;
  image?: string;
  place?: string;
  type?: string;
  priceLevel?: PriceLevel;
  tags?: string[];
  remark?: string;
  supportTakeout?: boolean;
}

export interface Drink {
  id: string;
  name: string;
  image?: string;
  brand?: string;
}

export interface HistoryItem {
  id: string;
  itemId: string;
  type: PickKind;
  dishId?: string; // 兼容旧字段
  dishName: string;
  place?: string;
  region?: Region;
  brand?: string;
  image?: string;
  timestamp: number;
  tags?: string[];
  items?: CartItemChoice[];
}

export interface Settings {
  avoidRecentDays: number;
}
