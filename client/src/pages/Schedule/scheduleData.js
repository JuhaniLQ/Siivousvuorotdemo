const millisecondsPerWeek = 7 * 24 * 60 * 60 * 1000;

export const assignmentKey = (date, customerId) => `${date}:${customerId}`;

function hasRegularVisit(regularCleaning, date) {
    if (!regularCleaning || regularCleaning.paused || date < regularCleaning.startsOn) return false;

    const elapsed = Date.parse(`${date}T00:00:00Z`) - Date.parse(`${regularCleaning.startsOn}T00:00:00Z`);
    return elapsed % (regularCleaning.repeatEveryWeeks * millisecondsPerWeek) === 0;
}

export function visitsOnDate(customers, date) {
    return customers.flatMap((customer) => {
        const regular = hasRegularVisit(customer.regularCleaning, date);
        const extras = (customer.extraVisits ?? []).filter((visit) => visit.visitDate === date);
        return regular || extras.length ? [{ customer, regular, extras }] : [];
    });
}

export async function loadDirectory(directory, signal) {
    const response = await fetch(`/api/v1.0/${directory}`, { signal });
    if (!response.ok) throw new Error(`Could not load ${directory}`);
    const records = await response.json();
    if (!Array.isArray(records)) throw new Error(`Expected a list of ${directory}`);
    return records;
}
