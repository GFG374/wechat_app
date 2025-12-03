import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { View, Button, Image, Picker, Text, MovableArea, MovableView } from "@tarojs/components";
import Taro, { useDidShow } from "@tarojs/taro";
import type { Dish, Drink, HistoryItem, Settings } from "../../types";
import {
  addExtraBrand,
  addExtraRegion,
  addHistory,
  defaultBrands,
  defaultRegions,
  getDishes,
  getDrinks,
  getExtraBrands,
  getExtraRegions,
  getHistory,
  getSettings,
  getRegionBlacklist,
  getBrandBlacklist
} from "../../services/storage";
import { randomPickDish } from "../../utils/randomPickDish";
import { safeNavigateTo } from "../../utils/navigation";
import "./index.less";

const Index: React.FC = () => {
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [drinks, setDrinks] = useState<Drink[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [picked, setPicked] = useState<
    (Dish & { kind: "dish" }) | (Drink & { kind: "drink" }) | null
  >(null);
  const [message, setMessage] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [regionFilter, setRegionFilter] = useState<string>("全部");
  const [brandFilter, setBrandFilter] = useState<string>("全部");
  const [pickMode, setPickMode] = useState<"all" | "dish" | "drink">("all");
  const [filterVisible, setFilterVisible] = useState(false);
  const [fabPos, setFabPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const movedRef = useRef(false);
  const systemInfoRef = useRef<Taro.getSystemInfoSync.Result | null>(null);

  const [regionOptions, setRegionOptions] = useState<string[]>([]);
  const [brandOptions, setBrandOptions] = useState<string[]>([]);

  const showRegion = pickMode === "all" || pickMode === "dish";
  const showBrand = pickMode === "all" || pickMode === "drink";

  const navigateToAdd = (type: "dish" | "drink") => {
    const url = type === "dish" ? "/pages/dish-edit/index" : "/pages/drink-edit/index";
    safeNavigateTo(url);
  };

  const promptAdd = async (type: "dish" | "drink" | "both") => {
    if (type === "both") {
      try {
        const res = await Taro.showActionSheet({
          itemList: ["去添加主食", "去添加奶茶", "取消"]
        });
        if (res.tapIndex === 0) navigateToAdd("dish");
        if (res.tapIndex === 1) navigateToAdd("drink");
      } catch (error) {
        // 用户取消
      }
      return;
    }
    const modal = await Taro.showModal({
      title: "暂无数据",
      content: type === "dish" ? "当前区域下没有主食，去添加吗？" : "当前品牌下没有奶茶，去添加吗？",
      confirmText: "去添加",
      cancelText: "不用了"
    });
    if (modal.confirm) {
      navigateToAdd(type);
    }
  };

  const loadAll = useCallback(async () => {
    const [dishList, drinkList, historyList, userSettings] = await Promise.all([
      getDishes(),
      getDrinks(),
      getHistory(),
      getSettings()
    ]);
    setDishes(dishList);
    setDrinks(drinkList);
    setHistory(historyList);
    setSettings(userSettings);
    if (!systemInfoRef.current) {
      const info = Taro.getSystemInfoSync();
      systemInfoRef.current = info;
      const btnWidth = (info.windowWidth * 140) / 750; // 140rpx 等比换算
      setFabPos({
        x: Math.max(info.windowWidth - btnWidth - 12, 8),
        y: Math.max((info.statusBarHeight || 20) + 12, 8)
      });
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useDidShow(() => {
    loadAll();
  });

  const refreshOptions = useCallback(
    async (nextDishes: Dish[] = dishes, nextDrinks: Drink[] = drinks) => {
      const [extraRegionList, extraBrandList, blockedRegions, blockedBrands] = await Promise.all([
        getExtraRegions(),
        getExtraBrands(),
        getRegionBlacklist(),
        getBrandBlacklist()
      ]);
      const blockedRegionSet = new Set(blockedRegions);
      const blockedBrandSet = new Set(blockedBrands);
      const regions = Array.from(
        new Set(
          [...defaultRegions, ...extraRegionList, ...nextDishes.map((d) => d.region).filter(Boolean)].filter(
            (n) => !blockedRegionSet.has(n)
          )
        )
      );
      const brands = Array.from(
        new Set(
          [...defaultBrands, ...extraBrandList, ...nextDrinks.map((d) => d.brand).filter(Boolean)].filter(
            (n) => !blockedBrandSet.has(n)
          )
        )
      );
      setRegionOptions(regions);
      setBrandOptions(brands);
      if (!regions.includes(regionFilter)) setRegionFilter("全部");
      if (!brands.includes(brandFilter)) setBrandFilter("全部");
    },
    [brandFilter, regionFilter, dishes, drinks]
  );

  useEffect(() => {
    refreshOptions();
  }, [dishes, drinks, refreshOptions]);

  const cardHint = useMemo(() => {
    if (picked) return null;
    return message || "点击下面按钮，小盲盒为你抽取今日口味~";
  }, [picked, message]);

  const filterDishesByRegion = (list: Dish[]) => {
    if (!showRegion) return list;
    if (regionFilter === "全部") return list;
    return list.filter((d) => d.region === regionFilter);
  };

  const filterDrinksByBrand = (list: Drink[]) => {
    if (!showBrand) return list;
    if (brandFilter === "全部") return list;
    return list.filter((d) => d.brand === brandFilter);
  };

  const handlePick = async () => {
    if (!settings) return;
    const filteredDishes = filterDishesByRegion(dishes);
    const filteredDrinks = filterDrinksByBrand(drinks);

    if (pickMode === "dish" && !filteredDishes.length) {
      await promptAdd("dish");
      return;
    }
    if (pickMode === "drink" && !filteredDrinks.length) {
      await promptAdd("drink");
      return;
    }
    if (pickMode === "all" && !filteredDishes.length && !filteredDrinks.length) {
      await promptAdd("both");
      return;
    }

    setLoading(true);
    const result = randomPickDish(dishes, drinks, history, settings, {
      mode: pickMode,
      region: regionFilter,
      brand: brandFilter
    });
    setPicked(result.picked);
    setMessage(result.reason);
    setTimeout(() => setLoading(false), 360);
  };

  const handleConfirm = async () => {
    if (!picked) return;
    await addHistory({
      dishId: picked.id,
      itemId: picked.id,
      type: picked.kind,
      dishName: picked.name,
      region: picked.kind === "dish" ? picked.region : undefined,
      brand: picked.kind === "drink" ? picked.brand : undefined,
      image: picked.image
    });
    const updatedHistory = await getHistory();
    setHistory(updatedHistory);
    Taro.showToast({ title: "已收录到历史啦", icon: "success" });
  };

  const handleRefresh = () => {
    handlePick();
  };

  useEffect(() => {
    if (pickMode === "dish") {
      setBrandFilter("全部");
    }
    if (pickMode === "drink") {
      setRegionFilter("全部");
    }
  }, [pickMode]);

  const regionRange = useMemo(() => ["全部", ...regionOptions], [regionOptions]);
  const brandRange = useMemo(() => ["全部", ...brandOptions], [brandOptions]);

  const card = picked ? (
    <View className="pick-card">
      {picked.image ? (
        <Image className="pick-image" src={picked.image} mode="aspectFill" />
      ) : (
        <View className="pick-image placeholder">暂无照片</View>
      )}
      <View className="pill kind">{picked.kind === "dish" ? "主食" : "奶茶"}</View>
      <View className="pick-title">{picked.name}</View>
      {picked.kind === "dish" ? (
        <View className="pick-place">区域：{picked.region || "未填写"}</View>
      ) : (
        <View className="pick-place">品牌：{picked.brand || "未填写"}</View>
      )}
      {message && <View className="hint">{message}</View>}
    </View>
  ) : (
    <View className="pick-card placeholder">
      <View className="pick-title">今天吃什么？</View>
      <View className="hint">{cardHint}</View>
    </View>
  );

  return (
    <View className="page index">
      <View className="hero card">
        <View className="title">小敏大人今天要吃什么呢～</View>
        <View className="subtitle">记录爱吃的店，轻轻一抽，就知道今天吃什么啦</View>
      </View>

      <View className={`card pick ${loading ? "loading" : ""}`}>{card}</View>

      <View className="actions">
        <Button className="btn-primary" onClick={handlePick} loading={loading}>
          盲盒抽一抽 ✨
        </Button>
        <Button className="btn-ghost" onClick={handleRefresh} disabled={loading}>
          再摇一个~
        </Button>
        <Button className="btn-primary" onClick={handleConfirm} disabled={!picked}>
          就它啦（记入历史）
        </Button>
      </View>

      <MovableArea className="fab-area" scaleArea>
        <MovableView
          className="filter-fab"
          direction="all"
          inertia
          damping={80}
          x={fabPos.x}
          y={fabPos.y}
          onChange={(e) => {
            if (e.detail.source === "touch") {
              movedRef.current = true;
              setFabPos({ x: e.detail.x, y: e.detail.y });
            }
          }}
          onTouchEnd={() => setTimeout(() => (movedRef.current = false), 120)}
          onTap={() => {
            if (movedRef.current) return;
            setFilterVisible(true);
          }}
          onClick={() => {
            if (movedRef.current) return;
            setFilterVisible(true);
          }}
        >
          <Text className="filter-fab-label">偏好</Text>
        </MovableView>
      </MovableArea>

      {filterVisible && (
        <View className="filter-mask" onClick={() => setFilterVisible(false)}>
          <View className="filter-sheet" onClick={(e) => e.stopPropagation()}>
            <View className="filter-title">抽取偏好</View>
            <View className="mode-switch">
              {[
                { key: "all", label: "主食+奶茶" },
                { key: "dish", label: "只抽主食" },
                { key: "drink", label: "只抽奶茶" }
              ].map((item) => (
                <View
                  key={item.key}
                  className={`mode-pill ${pickMode === item.key ? "active" : ""}`}
                  onClick={() => setPickMode(item.key as typeof pickMode)}
                >
                  {item.label}
                </View>
              ))}
            </View>

            {showRegion && (
              <View className="filter-row">
                <Text className="filter-label">区域（主食）</Text>
                <Picker
                  mode="selector"
                  range={regionRange}
                  value={Math.max(regionRange.indexOf(regionFilter), 0)}
                  onChange={(e) => {
                    const value = regionRange[Number(e.detail.value)];
                    setRegionFilter(value || "全部");
                  }}
                >
                  <View className="filter-pill">{regionFilter}</View>
                </Picker>
              </View>
            )}

            {showBrand && (
              <View className="filter-row">
                <Text className="filter-label">品牌（奶茶）</Text>
                <Picker
                  mode="selector"
                  range={brandRange}
                  value={Math.max(brandRange.indexOf(brandFilter), 0)}
                  onChange={(e) => {
                    const value = brandRange[Number(e.detail.value)];
                    setBrandFilter(value || "全部");
                  }}
                >
                  <View className="filter-pill">{brandFilter}</View>
                </Picker>
              </View>
            )}

            <View className="filter-actions">
              <Button
                className="btn-primary"
                onClick={() => {
                  setFilterVisible(false);
                  handlePick();
                }}
              >
                保存并立即抽
              </Button>
              <Button className="btn-ghost" onClick={() => setFilterVisible(false)}>
                关闭
              </Button>
            </View>
          </View>
        </View>
      )}
    </View>
  );
};

export default Index;
