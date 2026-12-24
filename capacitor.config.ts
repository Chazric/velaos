import type { CapacitorConfig } from "@capacitor/cli";

const serverUrl = process.env.VELAOS_APP_URL || "https://velaos-c0j4.onrender.com";

const config: CapacitorConfig = {
  appId: "com.redreishi.velaos",
  appName: "VelaOS",
  webDir: "capacitor-web",
  server: {
    url: serverUrl,
    cleartext: false,
    allowNavigation: ["velaos-c0j4.onrender.com", "*.onrender.com", "*.velaos.io", "checkout.stripe.com"],
  },
  ios: {
    contentInset: "automatic",
    backgroundColor: "#2E254B",
    preferredContentMode: "mobile",
  },
};

export default config;
