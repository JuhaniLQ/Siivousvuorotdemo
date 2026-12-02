const millisecondsPerWeek = 7 * 24 * 60 * 60 * 1000;

export const dailyMinutesLimit = 7 * 60;
export const dailyCustomerLimit = 3;
export const assignmentKey = (date, customerId) => `${date}:${customerId}`;

export function formatMinutes(minutes) {
    const hours = Math.floor(minutes / 60);
    const remainder = minutes % 60;
    if (hours === 0) return `${remainder} min`;
    return remainder === 0 ? `${hours} h` : `${hours} h ${remainder} min`;
}

function hasRegularVisit(regularCleaning, date) {
    if (!regularCleaning || regularCleaning.paused || date < regularCleaning.startsOn) return false;

    const elapsed = Date.parse(`${date}T00:00:00Z`) - Date.parse(`${regularCleaning.startsOn}T00:00:00Z`);
    return elapsed % (regularCleaning.repeatEveryWeeks * millisecondsPerWeek) === 0;
}

function regularCleaningPlans(customer) {
    return customer.regularCleaningPlans ?? (customer.regularCleaning ? [customer.regularCleaning] : []);
}

export function regularCleaningOn(customer, date) {
    return regularCleaningPlans(customer).findLast(({ effectiveFrom }) => !effectiveFrom || effectiveFrom <= date) ?? null;
}

export function nextDateForPlan(plan, date) {
    if (!plan) return date;
    const start = Date.parse(`${plan.startsOn}T00:00:00Z`);
    const target = Date.parse(`${date}T00:00:00Z`);
    const interval = plan.repeatEveryWeeks * millisecondsPerWeek;
    const cycles = Math.max(0, Math.ceil((target - start) / interval));
    return new Date(start + cycles * interval).toISOString().slice(0, 10);
}

export function nextRegularVisit(customer, date) {
    const plans = regularCleaningPlans(customer);
    for (const [index, plan] of plans.entries()) {
        if (plan.paused) continue;
        const from = plan.effectiveFrom > date ? plan.effectiveFrom : date;
        const next = nextDateForPlan(plan, from);
        const cutoff = plans[index + 1]?.effectiveFrom;
        if (!cutoff || next < cutoff) return next;
    }
    return null;
}

export function visitsOnDate(customers, date) {
    return customers.flatMap((customer) => {
        const regularPlan = regularCleaningOn(customer, date);
        const regular = hasRegularVisit(regularPlan, date);
        const extras = (customer.extraVisits ?? []).filter((visit) => visit.visitDate === date);
        return regular || extras.length ? [{ customer, regular, regularPlan, extras }] : [];
    });
}

export function workloadByCleaner(visits, date, assignments) {
    const workloads = new Map();
    for (const visit of visits) {
        const employeeId = assignments.get(assignmentKey(date, visit.customer.customerId));
        if (employeeId == null) continue;

        const workload = workloads.get(employeeId) ?? { minutes: 0, customers: 0 };
        workload.minutes += visitMinutes(visit);
        workload.customers++;
        workloads.set(employeeId, workload);
    }
    return workloads;
}

export function assignedMinutesByCleaner(customers, dates, assignments) {
    const totals = new Map();
    for (const date of dates) {
        const workloads = workloadByCleaner(visitsOnDate(customers, date), date, assignments);
        for (const [employeeId, { minutes }] of workloads) {
            totals.set(employeeId, (totals.get(employeeId) ?? 0) + minutes);
        }
    }
    return totals;
}

function visitMinutes({ regularPlan, regular, extras }) {
    const regularMinutes = regular ? regularPlan.durationMinutes : 0;
    return regularMinutes + extras.reduce((total, visit) => total + visit.durationMinutes, 0);
}

export function summarizeVisits(visits) {
    let count = 0;
    let minutes = 0;
    for (const visit of visits) {
        count += Number(visit.regular) + visit.extras.length;
        minutes += visitMinutes(visit);
    }
    return { count, minutes };
}

export function projectedWorkload(visit, workload, alreadyAssigned) {
    const addedMinutes = alreadyAssigned ? 0 : visitMinutes(visit);
    const addedCustomers = alreadyAssigned ? 0 : 1;
    return {
        addedMinutes,
        addedCustomers,
        minutes: (workload?.minutes ?? 0) + addedMinutes,
        customers: (workload?.customers ?? 0) + addedCustomers,
    };
}

export async function loadDirectory(directory, signal) {
    const response = await fetch(`/api/v1.0/${directory}`, { signal });
    if (!response.ok) throw new Error(`Could not load ${directory}`);
    const records = await response.json();
    if (!Array.isArray(records)) throw new Error(`Expected a list of ${directory}`);
    return records;
}
