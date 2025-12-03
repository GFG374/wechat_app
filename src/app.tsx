import { useEffect, type PropsWithChildren } from "react";
import Taro from "@tarojs/taro";
import "./app.less";

const App: React.FC<PropsWithChildren> = ({ children }) => {
  useEffect(() => {
    // 关闭分享菜单，避免开发权限报错；后续如需分享，再按需求打开
    Taro.hideShareMenu();
  }, []);

  return children;
};

export default App;
