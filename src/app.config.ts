export default defineAppConfig({
  pages: [
    "pages/index/index",
    "pages/dish-list/index",
    "pages/drink-list/index",
    "pages/dish-edit/index",
    "pages/drink-edit/index",
    "pages/history/index"
  ],
  window: {
    backgroundTextStyle: "light",
    navigationBarBackgroundColor: "#ffffff",
    navigationBarTitleText: "小敏大人今天要吃什么呢～",
    navigationBarTextStyle: "black"
  },
  tabBar: {
    color: "#998894",
    selectedColor: "#FF6B95",
    backgroundColor: "#ffffff",
    list: [
      {
        pagePath: "pages/index/index",
        text: "盲盒"
      },
      {
        pagePath: "pages/dish-list/index",
        text: "菜品"
      },
      {
        pagePath: "pages/drink-list/index",
        text: "奶茶"
      },
      {
        pagePath: "pages/history/index",
        text: "历史"
      }
    ]
  }
});
