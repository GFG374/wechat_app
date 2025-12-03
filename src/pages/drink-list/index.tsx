import { useCallback, useEffect, useMemo, useState } from "react";
import { View, Button, Text, Image, Picker } from "@tarojs/components";
import Taro, { useDidShow } from "@tarojs/taro";
import type { Drink } from "../../types";
import {
  addHistory,
  clearSelection,
  addExtraBrand,
  deleteBrandOption,
  deleteDrink,
  addItemToSelection,
  removeItemFromSelection,
  getBrandBlacklist,
  getDrinks,
  getExtraBrands,
  getSelection,
  saveSelection,
  defaultBrands,
  type CurrentSelection
} from "../../services/storage";
import { safeNavigateTo } from "../../utils/navigation";
import "./index.less";

const DrinkList: React.FC = () => {
  const [drinks, setDrinks] = useState<Drink[]>([]);
  const [filterBrand, setFilterBrand] = useState<string>("全部");
  const [brands, setBrands] = useState<string[]>(["全部", ...defaultBrands]);
  const [selection, setSelection] = useState<CurrentSelection>({ dishes: [], drinks: [] });
  const [drawerOpen, setDrawerOpen] = useState(false);

  const loadDrinks = useCallback(async () => {
    const [list, extraBrands, blocked] = await Promise.all([getDrinks(), getExtraBrands(), getBrandBlacklist()]);
    const blockedSet = new Set(blocked);
    setDrinks(list);
    const merged = Array.from(
      new Set(
        ["全部", ...defaultBrands, ...extraBrands, ...list.map((d) => d.brand).filter(Boolean)].filter(
          (n) => !blockedSet.has(n)
        )
      )
    );
    setBrands(merged);
    if (!merged.includes(filterBrand)) {
      setFilterBrand("全部");
    }
  }, [filterBrand]);

  const refreshSelection = useCallback(async () => {
    const sel = await getSelection();
    setSelection(sel);
  }, []);

  const toggleDrawer = () => setDrawerOpen((v) => !v);

  useEffect(() => {
    loadDrinks();
    refreshSelection();
  }, [loadDrinks]);

  useDidShow(() => {
    loadDrinks();
    refreshSelection();
  });

  useEffect(() => {
    Taro.eventCenter.on("drink-updated", loadDrinks);
    Taro.eventCenter.on("selection-updated", refreshSelection);
    return () => {
      Taro.eventCenter.off("drink-updated", loadDrinks);
      Taro.eventCenter.off("selection-updated", refreshSelection);
    };
  }, [loadDrinks, refreshSelection]);

  const goCreate = () => {
    safeNavigateTo("/pages/drink-edit/index");
  };

  const goEdit = (id: string) => {
    safeNavigateTo(`/pages/drink-edit/index?id=${id}`);
  };

  const handleSelect = async (drink: Drink) => {
    const next = addItemToSelection(selection, undefined, drink);
    setSelection(next);
    await saveSelection(next);
    Taro.eventCenter.trigger("selection-updated");
    Taro.showToast({ title: "已加入套餐", icon: "success" });
  };

  const handleMinusDrink = async (id: string) => {
    const next = removeItemFromSelection(selection, "drink", id);
    setSelection(next);
    await saveSelection(next);
    Taro.eventCenter.trigger("selection-updated");
  };

  const handleMinusDish = async (id: string) => {
    const next = removeItemFromSelection(selection, "dish", id);
    setSelection(next);
    await saveSelection(next);
    Taro.eventCenter.trigger("selection-updated");
  };

  const handlePlusDish = async (dish: any) => {
    const next = addItemToSelection(selection, dish);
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
    const next = await deleteDrink(id);
    setDrinks(next);
    Taro.showToast({ title: "已删除", icon: "success" });
  };

  const filtered = useMemo(() => {
    if (filterBrand === "全部") return drinks;
    return drinks.filter((d) => d.brand === filterBrand);
  }, [drinks, filterBrand]);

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

  const handleManageBrands = async () => {
    try {
      const res = await Taro.showActionSheet({ itemList: ["新增品牌", "删除品牌"] });
      if (res.tapIndex === 0) {
        const modal = await Taro.showModal({
          title: "新增品牌",
          editable: true,
          placeholderText: "请输入品牌名称",
          confirmText: "添加",
          cancelText: "取消"
        } as Taro.showModal.Option & { editable?: boolean; placeholderText?: string });
        const name = (modal as { content?: string }).content?.trim();
        if (modal.confirm && name) {
          await addExtraBrand(name);
          await loadDrinks();
        }
      } else if (res.tapIndex === 1) {
        const options = brands.filter((b) => b !== "全部");
        if (!options.length) {
          Taro.showToast({ title: "没有可删除的品牌", icon: "none" });
          return;
        }
        const pick = await Taro.showActionSheet({ itemList: options });
        const target = options[pick.tapIndex];
        if (!target) return;
        const confirm = await Taro.showModal({
          title: "删除品牌",
          content: `确定删除「${target}」？`,
          confirmText: "删除",
          cancelText: "取消"
        });
        if (!confirm.confirm) return;
        await deleteBrandOption(target);
        await loadDrinks();
      }
    } catch (error) {
      // 用户取消
    }
  };

  return (
    <View className="page drink-list">
      <View className="space-between header">
        <View className="section-title">奶茶管理</View>
        <View className="filters">
          <Picker
            mode="selector"
            range={brands}
            value={brands.indexOf(filterBrand)}
            onChange={(e) => setFilterBrand(brands[Number(e.detail.value)] || "全部")}
          >
            <View className="filter-pill">{filterBrand}</View>
          </Picker>
          <Button size="mini" className="btn-ghost" onClick={handleManageBrands}>
            编辑
          </Button>
          <Button size="mini" className="btn-primary" onClick={goCreate}>
            新增
          </Button>
        </View>
      </View>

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
                      <Button size="mini" className="btn-ghost" onClick={() => handleMinusDish(item.id)}>
                        -
                      </Button>
                      <Text className="qty">{item.qty}</Text>
                      <Button size="mini" className="btn-primary" onClick={() => handlePlusDish(item)}>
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
                      <Button size="mini" className="btn-primary" onClick={() => handleSelect(item)}>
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

      {!drinks.length && <View className="empty card">还没有奶茶，先新增一个吧～</View>}
      {!!drinks.length && !filtered.length && <View className="empty card">该品牌还没有奶茶</View>}

      {filtered.map((drink) => (
        <View className="card item" key={drink.id}>
          <View className="item-body">
            <View className="thumb">
              {drink.image ? (
                <Image className="thumb-img" src={drink.image} mode="aspectFill" />
              ) : (
                <View className="thumb-placeholder">暂无图片</View>
              )}
            </View>
            <View className="content">
              <View className="space-between top">
                <View className="name">{drink.name}</View>
                {!!drink.brand && <Text className="pill brand">{drink.brand}</Text>}
              </View>
              <View className="meta">品牌：{drink.brand || "未标注"}</View>
              <View className="actions">
                <Button size="mini" className="btn-primary" onClick={() => handleSelect(drink)}>
                  选它
                </Button>
                <Button size="mini" className="btn-ghost" onClick={() => goEdit(drink.id)}>
                  编辑
                </Button>
                <Button size="mini" className="btn-danger" onClick={() => handleDelete(drink.id)}>
                  删除
                </Button>
              </View>
            </View>
          </View>
        </View>
      ))}
    </View>
  );
};

export default DrinkList;
