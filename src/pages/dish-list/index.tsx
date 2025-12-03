import { useCallback, useEffect, useMemo, useState } from "react";
import { View, Button, Text, Image, Picker } from "@tarojs/components";
import Taro, { useDidShow } from "@tarojs/taro";
import type { Dish } from "../../types";
import {
  addExtraRegion,
  addHistory,
  deleteDish,
  deleteRegionOption,
  addItemToSelection,
  removeItemFromSelection,
  clearSelection,
  getDishes,
  getExtraRegions,
  getRegionBlacklist,
  getSelection,
  saveSelection,
  defaultRegions,
  type CurrentSelection
} from "../../services/storage";
import { safeNavigateTo } from "../../utils/navigation";
import "./index.less";

const DishList: React.FC = () => {
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [filterRegion, setFilterRegion] = useState<string>("全部");
  const [regions, setRegions] = useState<string[]>(["全部", ...defaultRegions]);
  const [selection, setSelection] = useState<CurrentSelection>({ dishes: [], drinks: [] });
  const [drawerOpen, setDrawerOpen] = useState(false);

  const loadDishes = useCallback(async () => {
    const [list, extra, blocked] = await Promise.all([getDishes(), getExtraRegions(), getRegionBlacklist()]);
    const blockedSet = new Set(blocked);
    setDishes(list);
    const merged = Array.from(
      new Set(
        ["全部", ...defaultRegions, ...extra, ...list.map((d) => d.region).filter(Boolean)].filter(
          (n) => !blockedSet.has(n)
        )
      )
    );
    setRegions(merged);
    if (!merged.includes(filterRegion)) {
      setFilterRegion("全部");
    }
  }, [filterRegion]);

  const refreshSelection = useCallback(async () => {
    const sel = await getSelection();
    setSelection(sel);
  }, []);

  const toggleDrawer = () => setDrawerOpen((v) => !v);

  useEffect(() => {
    loadDishes();
    refreshSelection();
  }, [loadDishes]);

  useDidShow(() => {
    loadDishes();
    refreshSelection();
  });

  useEffect(() => {
    Taro.eventCenter.on("dish-updated", loadDishes);
    Taro.eventCenter.on("selection-updated", refreshSelection);
    return () => {
      Taro.eventCenter.off("dish-updated", loadDishes);
      Taro.eventCenter.off("selection-updated", refreshSelection);
    };
  }, [loadDishes, refreshSelection]);

  const goCreate = () => {
    safeNavigateTo("/pages/dish-edit/index");
  };

  const goEdit = (id: string) => {
    safeNavigateTo(`/pages/dish-edit/index?id=${id}`);
  };

  const handleSelect = async (dish: Dish) => {
    const next = addItemToSelection(selection, dish);
    setSelection(next);
    await saveSelection(next);
    Taro.eventCenter.trigger("selection-updated");
    Taro.showToast({ title: "已加入套餐", icon: "success" });
  };

  const handleMinus = async (dishId: string) => {
    const next = removeItemFromSelection(selection, "dish", dishId);
    setSelection(next);
    await saveSelection(next);
    Taro.eventCenter.trigger("selection-updated");
  };

  const handleSelectDrink = async (drink: any) => {
    const next = addItemToSelection(selection, undefined, drink);
    setSelection(next);
    await saveSelection(next);
    Taro.eventCenter.trigger("selection-updated");
  };

  const handleMinusDrink = async (id: string) => {
    const next = removeItemFromSelection(selection, "drink", id);
    setSelection(next);
    await saveSelection(next);
    Taro.eventCenter.trigger("selection-updated");
  };

  const handleClearCart = async () => {
    await clearSelection();
    setSelection({ dishes: [], drinks: [] });
    setDrawerOpen(false);
    Taro.eventCenter.trigger("selection-updated");
  };

  const handleDelete = async (id: string) => {
    const next = await deleteDish(id);
    setDishes(next);
    Taro.showToast({ title: "已删除", icon: "success" });
  };

  const filtered = useMemo(() => {
    if (filterRegion === "全部") return dishes;
    return dishes.filter((d) => d.region === filterRegion);
  }, [dishes, filterRegion]);

  const totalDishQty = useMemo(
    () => (selection.dishes || []).reduce((s, i) => s + i.qty, 0),
    [selection.dishes]
  );
  const totalDrinkQty = useMemo(
    () => (selection.drinks || []).reduce((s, i) => s + i.qty, 0),
    [selection.drinks]
  );
  const hasSelection = totalDishQty + totalDrinkQty > 0;

  const handleConfirmSelection = async () => {
    if (!hasSelection) {
      Taro.showToast({ title: "还没有选择", icon: "none" });
      return;
    }
    try {
      const items = [
        ...(selection.dishes || []).map((d) => ({
          id: d.id,
          type: "dish" as const,
          name: d.name,
          region: d.region,
          image: d.image,
          qty: d.qty
        })),
        ...(selection.drinks || []).map((dr) => ({
          id: dr.id,
          type: "drink" as const,
          name: dr.name,
          brand: dr.brand,
          image: dr.image,
          qty: dr.qty
        }))
      ];
      await addHistory({
        itemId: `order-${Date.now()}`,
        type: "order",
        dishName: "套餐",
        items
      });
      await clearSelection();
      setSelection({ dishes: [], drinks: [] });
      setDrawerOpen(false);
      Taro.eventCenter.trigger("selection-updated");
      Taro.showToast({ title: "套餐已保存", icon: "success" });
    } catch (error) {
      Taro.showToast({ title: "保存失败", icon: "none" });
    }
  };

  const handleManageRegions = async () => {
    try {
      const res = await Taro.showActionSheet({ itemList: ["新增区域", "删除区域"] });
      if (res.tapIndex === 0) {
        const modal = await Taro.showModal({
          title: "新增区域",
          editable: true,
          placeholderText: "请输入区域名称",
          confirmText: "添加",
          cancelText: "取消"
        } as Taro.showModal.Option & { editable?: boolean; placeholderText?: string });
        const name = (modal as { content?: string }).content?.trim();
        if (modal.confirm && name) {
          await addExtraRegion(name);
          await loadDishes();
        }
      } else if (res.tapIndex === 1) {
        const options = regions.filter((r) => r !== "全部");
        if (!options.length) {
          Taro.showToast({ title: "没有可删除的区域", icon: "none" });
          return;
        }
        const pick = await Taro.showActionSheet({ itemList: options });
        const target = options[pick.tapIndex];
        if (!target) return;
        const confirm = await Taro.showModal({
          title: "删除区域",
          content: `确定删除「${target}」？`,
          confirmText: "删除",
          cancelText: "取消"
        });
        if (!confirm.confirm) return;
        await deleteRegionOption(target);
        await loadDishes();
      }
    } catch (error) {
      // 用户取消
    }
  };

  return (
    <View className="page dish-list">
      <View className="space-between header">
        <View className="section-title">菜品管理</View>
        <View className="filters">
          <Picker
            mode="selector"
            range={regions}
            value={regions.indexOf(filterRegion)}
            onChange={(e) => setFilterRegion(regions[Number(e.detail.value)] || "全部")}
          >
            <View className="filter-pill">{filterRegion}</View>
          </Picker>
          <Button size="mini" className="btn-ghost" onClick={handleManageRegions}>
            编辑
          </Button>
          <Button size="mini" className="btn-primary" onClick={goCreate}>
            新增
          </Button>
        </View>
      </View>

      {!dishes.length && <View className="empty card">还没有菜品，先新增一个吧～</View>}
      {!!dishes.length && !filtered.length && <View className="empty card">该分区还没有菜品</View>}

      {filtered.map((dish) => (
        <View className="card item" key={dish.id}>
          <View className="item-body">
            <View className="thumb">
              {dish.image ? (
                <Image className="thumb-img" src={dish.image} mode="aspectFill" />
              ) : (
                <View className="thumb-placeholder">暂无图片</View>
              )}
            </View>
            <View className="content">
              <View className="space-between top">
                <View className="name">{dish.name}</View>
                <Text className="pill region">{dish.region || "未分区"}</Text>
              </View>
              <View className="meta">区域：{dish.region || "未填写"}</View>
              <View className="actions">
                <Button size="mini" className="btn-primary" onClick={() => handleSelect(dish)}>
                  选它
                </Button>
                <Button size="mini" className="btn-ghost" onClick={() => goEdit(dish.id)}>
                  编辑
                </Button>
                <Button size="mini" className="btn-danger" onClick={() => handleDelete(dish.id)}>
                  删除
                </Button>
              </View>
            </View>
          </View>
        </View>
      ))}

      {hasSelection && (
        <>
          {drawerOpen && <View className="cart-mask" onClick={() => setDrawerOpen(false)} />}
          {drawerOpen && (
            <View className="cart-drawer">
              <View className="cart-drawer-header">
                <Text>已选</Text>
                <Text className="clear" onClick={handleClearCart}>
                  清空
                </Text>
              </View>
              <View className="cart-list">
                {(selection.dishes || []).map((item) => (
                  <View className="cart-item" key={item.id}>
                    <View className="cart-main">
                      {item.image ? (
                        <Image className="cart-thumb" src={item.image} mode="aspectFill" lazyLoad />
                      ) : (
                        <View className="cart-thumb placeholder">图</View>
                      )}
                      <View>
                        <View className="name">{item.name}</View>
                        <View className="meta">区域：{item.region || "未填写"}</View>
                      </View>
                    </View>
                    <View className="qty-control">
                      <Button size="mini" className="btn-ghost" onClick={() => handleMinus(item.id)}>
                        -
                      </Button>
                      <Text className="qty">{item.qty}</Text>
                      <Button size="mini" className="btn-primary" onClick={() => handleSelect(item)}>
                        +
                      </Button>
                    </View>
                  </View>
                ))}
                {(selection.drinks || []).map((item) => (
                  <View className="cart-item" key={item.id}>
                    <View className="cart-main">
                      {item.image ? (
                        <Image className="cart-thumb" src={item.image} mode="aspectFill" lazyLoad />
                      ) : (
                        <View className="cart-thumb placeholder">图</View>
                      )}
                      <View>
                        <View className="name">{item.name}</View>
                        <View className="meta">品牌：{item.brand || "未标注"}</View>
                      </View>
                    </View>
                    <View className="qty-control">
                      <Button size="mini" className="btn-ghost" onClick={() => handleMinusDrink(item.id)}>
                        -
                      </Button>
                      <Text className="qty">{item.qty}</Text>
                      <Button size="mini" className="btn-primary" onClick={() => handleSelectDrink(item)}>
                        +
                      </Button>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          )}
          <View className="cart-bar">
            <View className="cart-top">
              <View className="cart-left">
                <View className="cart-icon" onClick={toggleDrawer}>
                  🛒
                </View>
                <View>
                  <View className="cart-count">
                    已选 {totalDishQty + totalDrinkQty} 份
                  </View>
                  <View className="cart-sub">
                    主食 {totalDishQty} · 奶茶 {totalDrinkQty}
                  </View>
                </View>
              </View>
              <View className="cart-actions">
                <Button size="mini" className="btn-primary" onClick={handleConfirmSelection}>
                  选好了
                </Button>
              </View>
            </View>
          </View>
        </>
      )}
    </View>
  );
};

export default DishList;
