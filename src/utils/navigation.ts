import Taro from "@tarojs/taro";

/**
 * Safer navigation that falls back to redirect when navigateTo times out.
 * Helps avoid "navigateTo:fail timeout" in some devices.
 */
export async function safeNavigateTo(url: string) {
  try {
    await Taro.navigateTo({ url });
    return;
  } catch (error: any) {
    const msg = error?.errMsg || "";
    if (typeof msg === "string" && msg.includes("timeout")) {
      try {
        await Taro.redirectTo({ url });
        return;
      } catch (fallbackError) {
        console.warn("redirectTo fallback failed", url, fallbackError);
      }
    }
    console.warn("navigateTo failed", url, error);
    Taro.showToast({ title: "页面打开失败", icon: "none" });
  }
}
