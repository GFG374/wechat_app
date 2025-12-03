import { useEffect, useState } from "react";
import { View, Slider, Text } from "@tarojs/components";
import Taro from "@tarojs/taro";
import type { Settings } from "../../types";
import { getSettings, saveSettings } from "../../services/storage";
import "./index.less";

const SettingsPage: React.FC = () => {
  const [settings, setSettings] = useState<Settings | null>(null);

  useEffect(() => {
    (async () => {
      const value = await getSettings();
      setSettings(value);
    })();
  }, []);

  const updateSettings = async (patch: Partial<Settings>) => {
    if (!settings) return;
    const next = { ...settings, ...patch };
    setSettings(next);
    await saveSettings(next);
    Taro.showToast({ title: "已保存偏好", icon: "success", duration: 800 });
  };

  if (!settings) return <View className="page settings">加载中...</View>;

  return (
    <View className="page settings">
      <View className="section-title">偏好设置 · 小心心</View>
      <View className="card">
        <View className="item column">
          <View className="label">避开最近 N 天吃过的店</View>
          <Slider
            min={0}
            max={14}
            step={1}
            showValue
            value={settings.avoidRecentDays}
            onChange={(e) => updateSettings({ avoidRecentDays: e.detail.value as number })}
          />
        </View>
      </View>
    </View>
  );
};

export default SettingsPage;
