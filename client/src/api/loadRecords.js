export async function loadRecords(resource, signal) {
    const response = await fetch(`/api/v1.0/${resource}`, { signal });
    if (!response.ok) throw new Error(`Could not load ${resource}`);
    const records = await response.json();
    if (!Array.isArray(records)) throw new Error(`Expected a list of ${resource}`);
    return records;
}
