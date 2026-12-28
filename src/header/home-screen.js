const base = "https://cdn.jx3box.com/static/mobile/pwa/";

function ensureTag(tag, key, value, attrs) {
    const existing = document.head.querySelector(`${tag}[${key}="${value}"]`);
    const element = existing || document.createElement(tag);
    Object.assign(element, { [key]: value }, attrs);
    if (!existing) document.head.appendChild(element);
}

export function registerHomeScreen() {
    const { hostname } = window.location;
    if (!["www.jx3box.com", "origin.jx3box.com"].includes(hostname)) return;
    // 保留有独立安装配置的子项目。
    if (document.head.querySelector('link[rel="manifest"]')) return;

    ensureTag("meta", "name", "apple-mobile-web-app-title", { content: "剑网3魔盒" });
    ensureTag("meta", "name", "apple-mobile-web-app-capable", { content: "yes" });
    ensureTag("meta", "name", "mobile-web-app-capable", { content: "yes" });
    ensureTag("link", "rel", "apple-touch-icon", { href: base + "icon-180.png", sizes: "180x180" });
    ensureTag("link", "rel", "manifest", { href: base + hostname.split(".")[0] + ".json" });
}
