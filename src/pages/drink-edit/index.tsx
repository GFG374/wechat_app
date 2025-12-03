import { useEffect, useMemo, useState } from "react";
import { View, Input, Button, Text, Image, Picker } from "@tarojs/components";
import Taro, { useRouter } from "@tarojs/taro";
import { nanoid } from "nanoid/non-secure";
import type { Drink } from "../../types";
import { addExtraBrand, defaultBrands, getDrinks, getExtraBrands, upsertDrink } from "../../services/storage";
import "./index.less";

const DrinkEdit: React.FC = () => {
  const router = useRouter();
  const editId = router.params.id;
  const isEdit = Boolean(editId);
  const [form, setForm] = useState<Drink>({
    id: nanoid(),
    name: "",
    image: "",
    brand: ""
  });
  const [brands, setBrands] = useState<string[]>(defaultBrands);

  useEffect(() => {
    (async () => {
      const extra = await getExtraBrands();
      setBrands(Array.from(new Set([...defaultBrands, ...extra])));
    })();
  }, []);

  useEffect(() => {
    if (!editId) return;
    (async () => {
      const list = await getDrinks();
      const target = list.find((d) => d.id === editId);
      if (target) {
        setForm({
          ...target,
          image: target.image || "",
          brand: target.brand || ""
        });
      }
    })();
  }, [editId]);

  const title = useMemo(() => (isEdit ? "编辑奶茶" : "新增奶茶"), [isEdit]);

  const updateField = <K extends keyof Drink>(key: K, value: Drink[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const goBackSafe = async () => {
    const pages = Taro.getCurrentPages?.() || [];
    if (pages.length > 1) {
      Taro.navigateBack();
    } else {
      Taro.switchTab({ url: "/pages/drink-list/index" });
    }
  };

  const handleSubmit = async () => {
    if (!form.name.trim()) {
      Taro.showToast({ title: "请填写奶茶名称", icon: "none" });
      return;
    }
    if (!form.brand?.trim()) {
      Taro.showToast({ title: "请选择品牌", icon: "none" });
      return;
    }
    const nextDrink: Drink = { ...form };
    await upsertDrink(nextDrink);
    Taro.eventCenter.trigger("drink-updated");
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
    <View className="page drink-edit">
      <View className="section-title">{title}</View>

      <View className="card form">
        <View className="field">
          <Text className="label">奶茶名称</Text>
          <Input
            value={form.name}
            placeholder="例如：芋圆奶茶"
            onInput={(e) => updateField("name", e.detail.value)}
          />
        </View>

        <View className="field">
          <Text className="label">品牌</Text>
          <Picker
            mode="selector"
            range={[...brands, "其他品牌"]}
            onChange={async (e) => {
              const idx = Number(e.detail.value);
              const selected = [...brands, "其他品牌"][idx];
              if (selected === "其他品牌") {
                const modal = await Taro.showModal({
                  title: "其他品牌",
                  editable: true,
                  placeholderText: "请输入品牌名称",
                  confirmText: "添加",
                  cancelText: "取消"
                } as Taro.showModal.Option & { editable?: boolean; placeholderText?: string });
                const content = (modal as { content?: string }).content?.trim();
                if (modal.confirm && content) {
                  const name = content;
                  await addExtraBrand(name);
                  const next = Array.from(new Set([...brands, name]));
                  setBrands(next);
                  updateField("brand", name);
                }
                return;
              }
              updateField("brand", selected || "");
            }}
            value={Math.max(brands.indexOf(form.brand || ""), 0)}
          >
            <View className="picker">{form.brand || "请选择品牌"}</View>
          </Picker>
        </View>

        <View className="field">
          <Text className="label">奶茶照片</Text>
          <View className="upload">
            {form.image ? (
              <Image className="preview" src={form.image} mode="aspectFill" />
            ) : (
              <View className="placeholder">未上传</View>
            )}
            <Button size="mini" className="upload-btn" onClick={() => void handleChooseImage()}>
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

export default DrinkEdit;
