import customerFixtures from "../../../vuorot.json" with { type: "json" };
import employeeFixtures from "../../../siivoojat.json" with { type: "json" };
import {
    dailyCustomerLimit, dailyMinutesLimit, isAbsentOn, summarizeVisits, visitsOnDate,
} from "../pages/Schedule/scheduleUtils.js";

const storageKey = "siivousvuorotdemo:v1";
const businessDate = new Intl.DateTimeFormat("sv-SE", { dateStyle: "short", timeZone: "Europe/Helsinki" });

function readDemo() {
    const saved = localStorage.getItem(storageKey);
    if (saved !== null) return JSON.parse(saved);

    return {
        customers: customerFixtures.map((customer, index) => ({
            ...customer,
            customerId: 101 + index,
            regularCleaningPlans: customer.regularCleaning ? [customer.regularCleaning] : [],
            extraVisits: (customer.extraVisits ?? []).map((visit, index) => ({ ...visit, visitId: index + 1 })),
        })),
        employees: structuredClone(employeeFixtures),
        assignments: [],
    };
}

export function subscribeToDemoChanges(refresh) {
    function onStorage(event) {
        if (event.storageArea === localStorage && (event.key === storageKey || event.key === null)) refresh();
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
}

function withDemoLock(action) {
    return navigator.locks?.request ? navigator.locks.request(storageKey, action) : action();
}

export async function resetDemo() {
    await withDemoLock(() => localStorage.removeItem(storageKey));
}

function requireRecord(record, message) {
    if (!record) throw new Error(message);
    return record;
}

function minutesOn(customer, date) {
    return summarizeVisits(visitsOnDate([customer], date)).minutes;
}

function clearUnusedAssignments(state, customer) {
    state.assignments = state.assignments.filter(({ customerId, date }) =>
        customerId !== customer.customerId || minutesOn(customer, date) > 0);
}

function changeAssignment(state, method, date, customerId, body, query) {
    if (method === "DELETE") {
        state.assignments = state.assignments.filter((entry) => entry.date !== date);
        return new Response(null, { status: 204 });
    }

    const customer = requireRecord(state.customers.find((entry) => entry.customerId === customerId), "Customer not found.");
    const current = state.assignments.find((entry) => entry.date === date && entry.customerId === customerId);
    if (query === "onlyIfUnassigned=true" && current) return Response.json({ ...current, alreadyAssigned: true });

    const { employeeId } = body;
    if (employeeId !== null) {
        const requestedMinutes = minutesOn(customer, date);
        if (!requestedMinutes) throw new Error("This customer has no visit on that date.");
        const employee = requireRecord(state.employees.find((entry) => entry.employeeId === employeeId), "Cleaner not found.");
        if (employee.unavailable || isAbsentOn(employee, date)) throw new Error("This cleaner is unavailable on that date.");

        const assignedMinutes = state.assignments
            .filter((entry) => entry.date === date && entry.employeeId === employeeId && entry.customerId !== customerId)
            .map((entry) => minutesOn(state.customers.find((customer) => customer.customerId === entry.customerId), date))
            .filter(Boolean);
        if (assignedMinutes.length >= dailyCustomerLimit) throw new Error("This cleaner already has 3 customers that day.");
        const remaining = Math.max(0, dailyMinutesLimit - assignedMinutes.reduce((sum, minutes) => sum + minutes, 0));
        if (requestedMinutes > remaining) {
            throw new Error(`This cleaner has ${remaining} minutes left. This customer needs ${requestedMinutes} minutes.`);
        }
    }

    if (current) state.assignments = state.assignments.filter((entry) => entry !== current);
    const assignment = { date, customerId, employeeId, alreadyAssigned: false };
    if (employeeId !== null) state.assignments.push(assignment);
    return Response.json(assignment);
}

function requireCurrentOrFuture(date, today) {
    if (!date || date < today) throw new Error("Choose today or a future date.");
}

function requireDuration(duration) {
    if (!Number.isInteger(duration) || duration <= 0) throw new Error("Estimated minutes must be a positive whole number.");
}

function changeCustomer(state, method, customerId, action, visitId, body, today) {
    const customer = requireRecord(state.customers.find((entry) => entry.customerId === customerId), "Customer not found.");
    if (action === "regular-cleaner") {
        const { regularEmployeeId } = body;
        if (regularEmployeeId !== null) {
            requireRecord(state.employees.find((entry) => entry.employeeId === regularEmployeeId && !entry.unavailable),
                "Cleaner is unavailable.");
        }
        customer.regularEmployeeId = regularEmployeeId;
        return Response.json(customerResponse(customer));
    }

    if (action === "regular-cleaning") {
        const { effectiveFrom, startsOn, repeatEveryWeeks, durationMinutes, paused } = body;
        requireCurrentOrFuture(effectiveFrom, today);
        requireDuration(durationMinutes);
        if (!startsOn || startsOn < effectiveFrom) throw new Error("First visit must be on or after the effective date.");
        if (![1, 2, 4].includes(repeatEveryWeeks)) throw new Error("Choose a supported repeat interval.");
        const plan = { effectiveFrom, startsOn, repeatEveryWeeks, durationMinutes, paused };
        customer.regularCleaningPlans = [
            ...customer.regularCleaningPlans.filter((entry) => entry.effectiveFrom !== effectiveFrom),
            plan,
        ].sort((a, b) => (a.effectiveFrom ?? "").localeCompare(b.effectiveFrom ?? ""));
        clearUnusedAssignments(state, customer);
        return Response.json(customerResponse(customer));
    }

    if (action !== "extra-visits") throw new Error("Unknown booking action.");
    const existing = method === "POST" ? null
        : requireRecord(customer.extraVisits.find((entry) => entry.visitId === visitId), "Extra visit not found.");
    if (existing) requireCurrentOrFuture(existing.visitDate, today);
    if (method === "DELETE") {
        customer.extraVisits = customer.extraVisits.filter((entry) => entry !== existing);
        clearUnusedAssignments(state, customer);
        return new Response(null, { status: 204 });
    }

    requireCurrentOrFuture(body.visitDate, today);
    requireDuration(body.durationMinutes);
    const visit = {
        visitId: existing?.visitId ?? Math.max(0, ...customer.extraVisits.map((entry) => entry.visitId)) + 1,
        ...body,
    };
    customer.extraVisits = [...customer.extraVisits.filter((entry) => entry !== existing), visit]
        .sort((a, b) => a.visitDate.localeCompare(b.visitDate) || a.visitId - b.visitId);
    if (existing) clearUnusedAssignments(state, customer);
    return Response.json(visit, { status: existing ? 200 : 201 });
}

function customerResponse(customer) {
    return { ...customer, regularCleaning: customer.regularCleaningPlans.at(-1) ?? null };
}

function shiftDate(date, days) {
    const value = new Date(`${date}T00:00:00Z`);
    value.setUTCDate(value.getUTCDate() + days);
    return value.toISOString().slice(0, 10);
}

function addAbsence(state, employeeId, { startDate, endDate, reason }, today) {
    const employee = requireRecord(state.employees.find((entry) => entry.employeeId === employeeId), "Employee not found.");
    if (!startDate || !endDate || endDate < startDate) throw new Error("End date must be on or after the start date.");

    const overlapping = new Set();
    let previousSize;
    do {
        previousSize = overlapping.size;
        for (const absence of employee.absences) {
            if (absence.startDate > shiftDate(endDate, 1) || absence.endDate < shiftDate(startDate, -1)) continue;
            overlapping.add(absence);
            if (absence.startDate < startDate) startDate = absence.startDate;
            if (absence.endDate > endDate) endDate = absence.endDate;
        }
    } while (overlapping.size !== previousSize);

    const existing = [...overlapping];
    const absence = {
        absenceId: existing[0]?.absenceId ?? Math.max(0, ...employee.absences.map((entry) => entry.absenceId)) + 1,
        employeeId, startDate, endDate,
        reason: reason || existing.find((entry) => entry.reason)?.reason || null,
    };
    employee.absences = [...employee.absences.filter((entry) => !overlapping.has(entry)), absence]
        .sort((a, b) => a.startDate.localeCompare(b.startDate));
    state.assignments = state.assignments.filter((entry) =>
        entry.employeeId !== employeeId || entry.date < today || entry.date < startDate || entry.date > endDate);
    return Response.json(absence, { status: 201 });
}

export async function fetchDemo(resource, { method = "GET", body, signal } = {}) {
    const today = businessDate.format(new Date());
    const [path, query] = resource.split("?");
    const [group, id, action, detail] = path.split("/");
    if (method === "GET") {
        signal?.throwIfAborted();
        const state = readDemo();
        if (path === "customers") return Response.json(state.customers.map((customer) => customerResponse(customer)));
        if (path === "employees") {
            return Response.json(state.employees.map((employee) => ({
                ...employee,
                absences: employee.absences.filter(({ endDate }) => endDate >= today),
            })));
        }
        if (path === "schedule/assignments") return Response.json(state.assignments);
        return Response.json({ detail: "Unknown demo resource." }, { status: 404 });
    }

    return withDemoLock(() => {
        signal?.throwIfAborted();
        const state = readDemo();
        const data = body ? JSON.parse(body) : undefined;
        let response;
        try {
            switch (group) {
                case "schedule":
                    response = changeAssignment(state, method, action, Number(detail), data, query);
                    break;
                case "customers":
                    response = changeCustomer(state, method, Number(id), action, Number(detail), data, today);
                    break;
                case "employees":
                    response = addAbsence(state, Number(id), data, today);
                    break;
                default:
                    return Response.json({ detail: "Unknown demo resource." }, { status: 404 });
            }
        } catch (error) {
            return Response.json({ detail: error.message }, { status: 400 });
        }

        localStorage.setItem(storageKey, JSON.stringify(state));
        return response;
    });
}
