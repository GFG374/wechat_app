import { useEffect, useMemo, useState } from "react";
import { View, Text, Input } from "@tarojs/components";
import dayjs from "dayjs";
import Taro, { useDidShow } from "@tarojs/taro";
import type { HistoryItem } from "../../types";
import { deleteHistoryItem, getHistory } from "../../services/storage";
import "./index.less";

const HistoryPage: React.FC = () => {
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [filterType, setFilterType] = useState<"all" | "dish" | "drink">("all");
  const [keyword, setKeyword] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const loadHistory = async () => {
    try {
      setLoading(true);
      const list = await getHistory();
      setHistory(list);
      const keys = Array.from(new Set(list.map((item) => dayjs(item.timestamp).format("YYYY-MM"))));
      setExpanded(new Set(keys.slice(0, 2)));
    } catch (error) {
      Taro.showToast({ title: "加载历史失败", icon: "none" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  useDidShow(() => {
    loadHistory();
  });

  const filtered = useMemo(() => {
    return history.filter((item) => {
      const matchType = filterType === "all" ? true : item.type === filterType;
      const text = `${item.dishName || ""} ${item.region || ""} ${item.brand || ""}`.toLowerCase();
      const matchKeyword = keyword.trim() ? text.includes(keyword.trim().toLowerCase()) : true;
      return matchType && matchKeyword;
    });
  }, [history, filterType, keyword]);

  const groups = useMemo(() => {
    const map = new Map<string, { label: string; items: HistoryItem[] }>();
    filtered.forEach((item) => {
      const key = dayjs(item.timestamp).format("YYYY-MM");
      const label = dayjs(item.timestamp).format("YYYY年MM月");
      if (!map.has(key)) map.set(key, { label, items: [] });
      map.get(key)!.items.push(item);
    });
    return Array.from(map.entries()).map(([key, value]) => ({ key, ...value }));
  }, [filtered]);

  const toggleGroup = (key: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const typeFilters = [
    { key: "all", label: "全部" },
    { key: "dish", label: "主食" },
    { key: "drink", label: "奶茶" }
  ] as const;

  const handleDeleteHistory = async (id: string) => {
    const confirm = await Taro.showModal({
      title: "删除记录",
      content: "确定删除这条历史记录吗？",
      confirmText: "删除",
      cancelText: "取消"
    });
    if (!confirm.confirm) return;
    const next = await deleteHistoryItem(id);
    setHistory(next);
  };

  return (
    <View className="page history">
      <View className="section-title">历史记录</View>

      <View className="filters-row">
        <View className="type-switch">
          {typeFilters.map((item) => (
            <Text
              key={item.key}
              className={`pill filter ${filterType === item.key ? "active" : ""}`}
              onClick={() => setFilterType(item.key)}
            >
              {item.label}
            </Text>
          ))}
        </View>
        <View className="search">
          <Input
            placeholder="搜索名称/区域/品牌"
            value={keyword}
            onInput={(e) => setKeyword(e.detail.value)}
            placeholderClass="search-placeholder"
          />
        </View>
      </View>

      {!loading && !filtered.length && (
        <View className="card empty">没有匹配的记录，换个关键词试试吧～</View>
      )}

      {groups.map((group) => {
        const open = expanded.has(group.key);
        return (
          <View className="month-group" key={group.key}>
            <View className="group-header" onClick={() => toggleGroup(group.key)}>
              <View className="group-title">{group.label}</View>
              <View className="group-meta">
                <Text className="group-count">{group.items.length} 条</Text>
                <Text className={`chevron ${open ? "open" : ""}`}>⌄</Text>
              </View>
            </View>
            {open &&
              group.items.map((item) => {
                const isOrder = item.type === "order" && item.items?.length;
                return (
                  <View className="card record" key={item.id}>
                    <View className="record-header">
                      <View className="record-meta">
                        <View className="name">{isOrder ? "套餐" : item.dishName}</View>
                        {!isOrder && (
                          <View className="place">
                            {item.type === "drink"
                              ? `品牌：${item.brand || "未填写"}`
                              : `区域：${item.region || "未填写"}`}
                          </View>
                        )}
                      </View>
                      <View className="record-tags">
                        <Text className={`pill type ${item.type === "drink" ? "drink" : item.type === "order" ? "order" : "dish"}`}>
                          {item.type === "drink" ? "奶茶" : item.type === "order" ? "套餐" : "主食"}
                        </Text>
                        <View className="time">{dayjs(item.timestamp).format("MM-DD")}</View>
                        <Text className="delete-btn" onClick={() => handleDeleteHistory(item.id)}>
                          删除
                        </Text>
                      </View>
                    </View>
                    {isOrder ? (
                      <View className="order-items">
                        {item.items?.map((sub) => (
                          <View className="order-item" key={sub.id}>
                            <View className="order-info">
                              <View className="name">{sub.name}</View>
                              <View className="place">
                                {sub.type === "drink"
                                  ? `品牌：${sub.brand || "未填写"}`
                                  : `区域：${sub.region || "未填写"}`}
                              </View>
                            </View>
                            <View className="order-qty">x{sub.qty}</View>
                          </View>
                        ))}
                      </View>
                    ) : null}
                  </View>
                );
              })}
          </View>
        );
      })}
    </View>
  );
};

export default HistoryPage;
