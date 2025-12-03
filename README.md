# 今天吃什么 · 盲盒点餐助手（Taro + React + TS）

依据 REMADE.MD 需求搭好的小程序雏形，包含盲盒抽菜、菜品管理、历史记录、偏好设置等基础页面，数据保存在本地 storage。

## 初始化与运行
```bash
# 安装依赖
pnpm install

# 微信小程序实时编译
pnpm dev:weapp
# 产出到 dist 后，用微信开发者工具导入（miniprogramRoot: dist，填真实 appid）
```

## 目录结构
- `config/`：Taro 编译配置（webpack5 + less）
- `src/app.config.ts`：路由与 tabBar（盲盒 / 菜品 / 历史 / 设置）
- `src/types.ts`：菜品、历史、设置类型定义
- `src/services/storage.ts`：封装 Taro storage 的 CRUD（含 seed mock 数据）
- `src/utils/randomPickDish.ts`：盲盒抽取逻辑（支持价位过滤、避免最近 N 天等）
- `src/pages/index/`：盲盒抽取页
- `src/pages/dish-list/`：菜品列表管理
- `src/pages/dish-edit/`：新增/编辑菜品
- `src/pages/history/`：历史记录
- `src/pages/settings/`：偏好设置
- `src/styles/`：全局样式与变量

## 后续可拓展
- 增加云端/后端接口替换本地 storage
- 更丰富的过滤策略（按餐别、距离、口味权重）
- Tab 图标、品牌主题色、动画优化
