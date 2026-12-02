const origin = (import.meta.env.VITE_API_ORIGIN ?? "").replace(/\/+$/, "");

export function apiUrl(resource) {
    return `${origin}/api/v1.0/${resource}`;
}
