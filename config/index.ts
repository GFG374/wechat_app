import { defineConfig } from "@tarojs/cli";
import devConfig from "./dev";
import prodConfig from "./prod";

const config = defineConfig({
  projectName: "wechat-eat-helper",
  date: "2025-12-02",
  designWidth: 750,
  deviceRatio: {
    640: 2.34 / 2,
    750: 1,
    828: 1.81 / 2
  },
  sourceRoot: "src",
  outputRoot: "dist",
  plugins: ["@tarojs/plugin-html"],
  defineConstants: {},
  copy: {
    patterns: [],
    options: {}
  },
  framework: "react",
  compiler: "webpack5",
  // Disable cache to avoid stale chunk mapping that can cause runtime module errors in devtools.
  cache: {
    enable: false
  },
  mini: {
    webpackChain(chain) {
      // Avoid extra dynamic chunks to prevent runtime "call of undefined" on page load.
      chain.optimization.splitChunks(false);
      chain.optimization.runtimeChunk(false);
    },
    // Keep all shared代码在主包，避免拆分 chunk 加载失败导致 runtime 报 “call of undefined”
    optimizeMainPackage: {
      enable: false
    },
    commonChunks: ["runtime", "vendors", "taro", "common"],
    postcss: {
      pxtransform: {
        enable: true,
        config: {}
      },
      url: {
        enable: true,
        config: {
          limit: 10240
        }
      },
      cssModules: {
        enable: false
      }
    }
  },
  h5: {
    publicPath: "/",
    staticDirectory: "static",
    postcss: {
      autoprefixer: {
        enable: true,
        config: {}
      },
      cssModules: {
        enable: false
      }
    }
  }
});

export default function mergeConfig() {
  if (process.env.NODE_ENV === "development") {
    return Object.assign({}, config, devConfig);
  }
  return Object.assign({}, config, prodConfig);
}
