const origin = (import.meta.env.VITE_API_ORIGIN ?? "").replace(/\/+$/, "");

export const demoMode = import.meta.env.MODE === "demo";

const demo = demoMode ? await import("./demoApi.js") : null;

export function apiFetch(resource, options) {
    return demo ? demo.fetchDemo(resource, options) : fetch(`${origin}/api/v1.0/${resource}`, options);
}

export function subscribeToDemoChanges(refresh) {
    return demo?.subscribeToDemoChanges(refresh);
}

export function resetDemo() {
    return demo?.resetDemo();
}
