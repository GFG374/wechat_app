import { useEffect, useMemo, useState } from "react";
import { View, Input, Picker, Button, Text, Image } from "@tarojs/components";
import Taro, { useRouter } from "@tarojs/taro";
import { nanoid } from "nanoid/non-secure";
import type { Dish } from "../../types";
import { addExtraRegion, defaultRegions, getDishes, getExtraRegions, upsertDish } from "../../services/storage";
import "./index.less";

const DishEdit: React.FC = () => {
  const router = useRouter();
  const editId = router.params.id;
  const isEdit = Boolean(editId);
  const [form, setForm] = useState<Dish>({
    id: nanoid(),
    name: "",
    region: "",
    image: ""
  });

  useEffect(() => {
    if (!editId) return;
    (async () => {
      const list = await getDishes();
      const target = list.find((d) => d.id === editId);
      if (target) {
        setForm({
          ...target,
          region: target.region || "",
          image: target.image || ""
        });
      }
    })();
  }, [editId]);

  const [regions, setRegions] = useState<string[]>(defaultRegions);

  useEffect(() => {
    (async () => {
      const extra = await getExtraRegions();
      setRegions(Array.from(new Set([...defaultRegions, ...extra])));
    })();
  }, []);

  const title = useMemo(() => (isEdit ? "编辑菜品" : "新增菜品"), [isEdit]);

  const updateField = <K extends keyof Dish>(key: K, value: Dish[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const goBackSafe = async () => {
    const pages = Taro.getCurrentPages?.() || [];
    if (pages.length > 1) {
      Taro.navigateBack();
    } else {
      Taro.switchTab({ url: "/pages/dish-list/index" });
    }
  };

  const handleSubmit = async () => {
    if (!form.name.trim()) {
      Taro.showToast({ title: "请填写菜品名称", icon: "none" });
      return;
    }
    if (!form.region.trim()) {
      Taro.showToast({ title: "请选择区域", icon: "none" });
      return;
    }
    const nextDish: Dish = { ...form };
    await upsertDish(nextDish);
    Taro.eventCenter.trigger("dish-updated");
    Taro.showToast({ title: "已保存", icon: "success" });
    setTimeout(() => {
      goBackSafe();
    }, 300);
  };

  const handleChooseImage = async () => {
    try {
      const res = await Taro.chooseImage({
        count: 1,
        sizeType: ["compressed"],
        sourceType: ["album", "camera"]
      });
      const tempPath = res.tempFilePaths?.[0];
      if (!tempPath) return;
      let savedPath = tempPath;
      try {
        const saved = await Taro.saveFile({ tempFilePath: tempPath });
        if ("savedFilePath" in saved && saved.savedFilePath) {
          savedPath = saved.savedFilePath;
        }
      } catch (error) {
        savedPath = tempPath;
      }
      updateField("image", savedPath);
    } catch (error) {
      Taro.showToast({ title: "选择图片失败", icon: "none" });
    }
  };

  return (
    <View className="page dish-edit">
      <View className="section-title">{title}</View>

      <View className="card form">
        <View className="field">
          <Text className="label">菜单名称</Text>
          <Input
            value={form.name}
            placeholder="例如：番茄牛腩饭"
            onInput={(e) => updateField("name", e.detail.value)}
          />
        </View>

        <View className="field">
          <Text className="label">区域</Text>
          <Picker
            mode="selector"
            range={[...regions, "其他区域"]}
            onChange={async (e) => {
              const idx = Number(e.detail.value);
              const selected = [...regions, "其他区域"][idx];
              if (selected === "其他区域") {
                const modal = await Taro.showModal({
                  title: "其他区域",
                  editable: true,
                  placeholderText: "请输入区域名称",
                  confirmText: "添加",
                  cancelText: "取消"
                } as Taro.showModal.Option & { editable?: boolean; placeholderText?: string });
                const content = (modal as { content?: string }).content?.trim();
                if (modal.confirm && content) {
                  const name = content;
                  await addExtraRegion(name);
                  const next = Array.from(new Set([...regions, name]));
                  setRegions(next);
                  updateField("region", name);
                }
                return;
              }
              updateField("region", selected || "");
            }}
            value={Math.max(regions.indexOf(form.region), 0)}
          >
            <View className="picker">{form.region || "请选择区域"}</View>
          </Picker>
        </View>

        <View className="field">
          <Text className="label">菜品照片</Text>
          <View className="upload">
            {form.image ? (
              <Image className="preview" src={form.image} mode="aspectFill" />
            ) : (
              <View className="placeholder">未上传</View>
            )}
            <Button size="mini" className="upload-btn" onClick={handleChooseImage}>
              选择图片
            </Button>
          </View>
        </View>
      </View>

      <Button className="btn-primary" onClick={handleSubmit}>
        保存
      </Button>
    </View>
  );
};

export default DishEdit;
