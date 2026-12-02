import { useEffect, useState } from "react";
import { apiFetch, subscribeToDemoChanges } from "../../api/apiUrl.js";
import { loadRecords } from "../../api/loadRecords.js";
import { matchesCityFilter } from "../../cityFilters.js";
import CityFilters from "../../components/CityFilters.jsx";
import DayVisits from "./DayVisits.jsx";
import { assignedMinutesByCleaner, assignmentKey, formatMinutes, summarizeVisits, visitsOnDate } from "./scheduleUtils.js";
import "./ScheduleCalendar.css";

const calendarLegend = [
    ["Selected date", "border border-2 border-warning bg-white"],
    ["Visits need a cleaner", "bg-danger"],
    ["All visits assigned", "bg-success"],
    ["No visits", "border bg-white"],
];
const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const helsinkiDate = new Intl.DateTimeFormat("sv-SE", { dateStyle: "short", timeZone: "Europe/Helsinki" });
const monthLabel = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const shortMonthLabel = new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" });
const weekLabel = new Intl.DateTimeFormat("en-GB", {
    day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
});
const dayLabel = new Intl.DateTimeFormat("en-GB", { dateStyle: "full", timeZone: "UTC" });

function shiftDays(date, days) {
    const result = new Date(date);
    result.setUTCDate(result.getUTCDate() + days);
    return result;
}

function startOfWeek(date) {
    return shiftDays(date, -((date.getUTCDay() + 6) % 7));
}

function isoWeekNumber(date) {
    const monday = startOfWeek(date);
    const weekYear = shiftDays(monday, 3).getUTCFullYear();
    const firstMonday = startOfWeek(new Date(Date.UTC(weekYear, 0, 4)));
    return 1 + (monday - firstMonday) / (7 * 24 * 60 * 60 * 1000);
}

function weeklyVisitCounts(customers, selectedDate) {
    const monday = startOfWeek(selectedDate);
    return weekdays.map((day, index) => {
        const date = shiftDays(monday, index).toISOString().slice(0, 10);
        return { day, date, count: customers === null ? null : summarizeVisits(visitsOnDate(customers, date)).count };
    });
}

function calendarWeeks(date, view) {
    const year = date.getUTCFullYear();
    const month = date.getUTCMonth();
    const first = view === "week" ? startOfWeek(date) : startOfWeek(new Date(Date.UTC(year, month, 1)));
    const last = view === "week" ? first : new Date(Date.UTC(year, month + 1, 0));
    const weeks = [];

    for (let week = first; week <= last; week = shiftDays(week, 7)) {
        weeks.push(Array.from({ length: 7 }, (_, day) => shiftDays(week, day)));
    }
    return weeks;
}

function shiftPeriod(date, view, amount) {
    if (view === "week") return shiftDays(date, 7 * amount);

    const year = date.getUTCFullYear();
    const month = date.getUTCMonth() + amount;
    const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    return new Date(Date.UTC(year, month, Math.min(date.getUTCDate(), lastDay)));
}

function ScheduleCalendar() {
    const todayKey = helsinkiDate.format(new Date());
    const [date, setDate] = useState(() => new Date(`${todayKey}T00:00:00Z`));
    const [selectedKey, setSelectedKey] = useState(todayKey);
    const [view, setView] = useState("month");
    const [showCleaners, setShowCleaners] = useState(false);
    const [selectedCities, setSelectedCities] = useState([]);
    const [customers, setCustomers] = useState(null);
    const [assignments, setAssignments] = useState(() => new Map());
    const [loadFailed, setLoadFailed] = useState(false);
    const [assigningRegulars, setAssigningRegulars] = useState(false);
    const [savingAssignments, setSavingAssignments] = useState(0);
    const [resetting, setResetting] = useState(false);
    const [resetResult, setResetResult] = useState(null);
    const [regularAssignmentResult, setRegularAssignmentResult] = useState(null);
    const weeks = calendarWeeks(date, view);
    const periodLabel = view === "month" ? monthLabel.format(date) : weekLabel.formatRange(weeks[0][0], weeks[0][6]);
    const selectedVisits = visitsOnDate(customers ?? [], selectedKey);
    const visibleCustomers = customers === null ? null
        : customers.filter(({ city }) => matchesCityFilter(city, selectedCities));
    const visibleVisits = selectedVisits.filter(({ customer }) => matchesCityFilter(customer.city, selectedCities));
    const unassignedVisits = selectedVisits.filter(({ customer }) => !assignments.has(assignmentKey(selectedKey, customer.customerId)));
    const result = regularAssignmentResult?.date === selectedKey ? regularAssignmentResult : null;
    const selectedDate = new Date(`${selectedKey}T00:00:00Z`);
    const selectedDateLabel = dayLabel.format(selectedDate);
    const weeklyCounts = weeklyVisitCounts(visibleCustomers, selectedDate);
    const weeklyMinutes = showCleaners
        ? assignedMinutesByCleaner(customers ?? [], weeklyCounts.map(({ date }) => date), assignments)
        : null;
    const peakCount = Math.max(1, ...weeklyCounts.map(({ count }) => count ?? 0));
    const hasAssignments = selectedVisits.some(({ customer }) => assignments.has(assignmentKey(selectedKey, customer.customerId)));

    function selectDate(key) {
        setDate(new Date(`${key}T00:00:00Z`));
        setSelectedKey(key);
    }

    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;
        function refresh() {
            Promise.all([loadRecords("customers", signal), loadRecords("schedule/assignments", signal)]).then(([records, saved]) => {
                if (signal.aborted) return;
                setCustomers(records);
                setAssignments(new Map(saved.map(({ date, customerId, employeeId }) => [assignmentKey(date, customerId), employeeId])));
                setLoadFailed(false);
            }).catch(() => {
                if (!signal.aborted) setLoadFailed(true);
            });
        }
        const unsubscribe = subscribeToDemoChanges(refresh);
        refresh();
        return () => {
            unsubscribe?.();
            controller.abort();
        };
    }, []);

    async function saveAssignment(day, customerId, employeeId, onlyIfUnassigned = false) {
        if (resetting) throw new Error("Wait for the assignment reset to finish.");
        setSavingAssignments((count) => count + 1);
        try {
            const query = onlyIfUnassigned ? "?onlyIfUnassigned=true" : "";
            const response = await apiFetch(`schedule/assignments/${day}/${customerId}${query}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ employeeId }),
            });
            if (!response.ok) {
                const problem = await response.json().catch(() => null);
                throw new Error(problem?.detail ?? "Couldn’t save the assignment. Try again.");
            }
            const saved = await response.json();
            setAssignments((current) => {
                const next = new Map(current);
                const key = assignmentKey(saved.date, saved.customerId);
                if (saved.employeeId == null) next.delete(key);
                else next.set(key, saved.employeeId);
                return next;
            });
            return saved;
        } finally {
            setSavingAssignments((count) => count - 1);
        }
    }

    async function assignRegularCleaners() {
        if (assigningRegulars || resetting || unassignedVisits.length === 0) return;
        setAssigningRegulars(true);
        setRegularAssignmentResult(null);
        setResetResult(null);

        const skipped = new Map();
        let assigned = 0;
        for (const { customer } of unassignedVisits) {
            const { customerId, regularEmployeeId } = customer;
            if (regularEmployeeId == null) {
                skipped.set(customerId, "No regular cleaner is set.");
                continue;
            }
            try {
                const saved = await saveAssignment(selectedKey, customerId, regularEmployeeId, true);
                if (!saved.alreadyAssigned) assigned++;
            } catch (failure) {
                skipped.set(customerId, failure.message || "Couldn’t save the assignment.");
            }
        }
        setRegularAssignmentResult({ date: selectedKey, assigned, skipped });
        setAssigningRegulars(false);
    }

    async function resetAssignments() {
        if (resetting || assigningRegulars || savingAssignments > 0 || !hasAssignments) return;
        if (!window.confirm(`Clear all cleaner assignments for ${selectedDateLabel}?`)) return;

        setResetting(true);
        setResetResult(null);
        try {
            const response = await apiFetch(`schedule/assignments/${selectedKey}`, { method: "DELETE" });
            if (!response.ok) throw new Error("Couldn’t reset the assignments.");
            setAssignments((current) => new Map([...current].filter(([key]) => !key.startsWith(`${selectedKey}:`))));
            setRegularAssignmentResult((current) => current?.date === selectedKey ? null : current);
            setResetResult({ date: selectedKey, message: "Assignments cleared." });
        } catch {
            setResetResult({ date: selectedKey, message: "Couldn’t reset the assignments. Try again.", failed: true });
        } finally {
            setResetting(false);
        }
    }

    return (
        <section className="schedule-page mt-3" aria-labelledby="calendar-period">
            <CityFilters selectedCities={selectedCities} onChange={setSelectedCities} />
            <div className="schedule-calendar-toolbar d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                <h2 id="calendar-period" className="h5 mb-0" aria-live="polite">{periodLabel}</h2>
                <div className="d-flex flex-wrap gap-2">
                    <div className="btn-group btn-group-sm" role="group" aria-label="Calendar navigation">
                        <button type="button" className="btn btn-outline-dark" aria-label={`Previous ${view}`}
                            onClick={() => setDate((current) => shiftPeriod(current, view, -1))}>Previous</button>
                        <button type="button" className="btn btn-outline-dark"
                            onClick={() => selectDate(todayKey)}>Today</button>
                        <button type="button" className="btn btn-outline-dark" aria-label={`Next ${view}`}
                            onClick={() => setDate((current) => shiftPeriod(current, view, 1))}>Next</button>
                    </div>
                    <div className="btn-group btn-group-sm" role="group" aria-label="Calendar view">
                        <button type="button" aria-pressed={view === "month"}
                            className={`btn ${view === "month" ? "btn-dark" : "btn-outline-dark"}`}
                            onClick={() => setView("month")}>Month</button>
                        <button type="button" aria-pressed={view === "week"}
                            className={`btn ${view === "week" ? "btn-dark" : "btn-outline-dark"}`}
                            onClick={() => setView("week")}>Week</button>
                    </div>
                </div>
            </div>
            <div className="d-flex flex-wrap align-items-start gap-3">
                <table className={`schedule-calendar table table-bordered mb-0 ${view === "week" ? "schedule-calendar-week" : ""}`}
                    aria-labelledby="calendar-period">
                    <thead>
                        <tr>
                            {weekdays.map((day) => <th key={day} scope="col" className="text-center bg-body-tertiary" abbr={day}>{day.slice(0, 3)}</th>)}
                        </tr>
                    </thead>
                    <tbody>
                        {weeks.map((week) => (
                            <tr key={week[0].toISOString()}>
                                {week.map((day) => {
                                    const key = day.toISOString().slice(0, 10);
                                    const today = key === todayKey;
                                    const outsideMonth = view === "month" && day.getUTCMonth() !== date.getUTCMonth();
                                    const monthChange = outsideMonth ? `switch to ${monthLabel.format(day)}` : null;
                                    const visits = visitsOnDate(visibleCustomers ?? [], key);
                                    const { count, minutes } = summarizeVisits(visits);
                                    const visitCount = `${count} ${count === 1 ? "visit" : "visits"}`;
                                    const totalTime = formatMinutes(minutes);
                                    const allAssigned = visits.every(({ customer }) => assignments.has(assignmentKey(key, customer.customerId)));
                                    const visitColor = count === 0 ? "" : allAssigned ? "bg-success text-white" : "bg-danger text-white";
                                    const visitLabel = count === 0 ? ""
                                        : `, ${visitCount}, ${totalTime}, ${allAssigned ? "all visits assigned" : "visits need a cleaner"}`;
                                    return (
                                        <td key={key} className={outsideMonth ? "bg-body-tertiary text-body-secondary" : undefined}>
                                            <button type="button" className={`schedule-day ${visitColor}`}
                                                aria-label={dayLabel.format(day) + (monthChange ? `, ${monthChange}` : "") + visitLabel}
                                                title={monthChange ? `Select ${dayLabel.format(day)} and ${monthChange}` : undefined}
                                                aria-current={today ? "date" : undefined}
                                                aria-pressed={key === selectedKey}
                                                onClick={() => selectDate(key)}>
                                                <time dateTime={key} className="schedule-day-date">
                                                    <span className={`schedule-day-number ${today ? "bg-dark text-white rounded-circle" : ""}`}>
                                                        {day.getUTCDate()}
                                                    </span>
                                                    {outsideMonth && (
                                                        <span className="schedule-day-month">{shortMonthLabel.format(day)}</span>
                                                    )}
                                                </time>
                                                {count > 0 && (
                                                    <span className="schedule-day-summary" aria-hidden="true">
                                                        <span>{visitCount}</span>
                                                        <span>{totalTime.replace(" h", "h").replace(" min", "m")}</span>
                                                    </span>
                                                )}
                                            </button>
                                        </td>
                                    );
                                })}
                            </tr>
                        ))}
                    </tbody>
                </table>
                <div>
                    <ul className="list-unstyled d-grid gap-2 mb-3" aria-label="Calendar legend">
                        {calendarLegend.map(([label, color]) => (
                            <li key={label} className="d-flex align-items-center gap-2">
                                <span className={"schedule-legend-swatch " + color} aria-hidden="true" />
                                {label}
                            </li>
                        ))}
                    </ul>
                    <button type="button" className="btn btn-sm btn-dark"
                        disabled={assigningRegulars || resetting || unassignedVisits.length === 0} onClick={assignRegularCleaners}>
                        {assigningRegulars ? "Assigning…" : "Assign regular cleaners"}
                    </button>
                    <div className="mt-2">
                        <button type="button" className="btn btn-sm btn-outline-dark" aria-controls="selected-day-details"
                            onClick={() => setShowCleaners((current) => !current)}>
                            {showCleaners ? "Show customers" : "Show cleaner workload"}
                        </button>
                    </div>
                    <div className="mt-2">
                        <button type="button" className="btn btn-sm btn-outline-danger"
                            disabled={resetting || assigningRegulars || savingAssignments > 0 || !hasAssignments}
                            onClick={resetAssignments}>{resetting ? "Resetting…" : "Reset assignments"}</button>
                    </div>
                    {resetResult?.date === selectedKey && (
                        <p className={`small mt-2 mb-0 ${resetResult.failed ? "text-danger" : ""}`}
                            role={resetResult.failed ? "alert" : "status"}>{resetResult.message}</p>
                    )}
                    {result && (
                        <p className="small mt-2 mb-0" role="status">
                            {result.assigned} assigned · {unassignedVisits.length} still need a cleaner
                        </p>
                    )}
                </div>
                <figure className="schedule-bar-chart mb-0">
                    <figcaption className="small fw-semibold mb-1">Week {isoWeekNumber(selectedDate)} visits by date</figcaption>
                    <ul className="schedule-chart-bars list-unstyled mb-0" aria-label="Visits by weekday">
                        {weeklyCounts.map(({ day, date: key, count }) => (
                            <li key={key} className="schedule-chart-day">
                                <button type="button" className="schedule-chart-select"
                                    aria-label={count === null ? day : `${day}, ${count} ${count === 1 ? "visit" : "visits"}`}
                                    aria-pressed={key === selectedKey} onClick={() => selectDate(key)}>
                                    <span className="schedule-chart-track" aria-hidden="true">
                                        <span className="schedule-chart-bar bg-dark rounded-top"
                                            style={{ height: `${(count ?? 0) / peakCount * 100}%` }}>
                                            <span className="schedule-chart-value small">{count}</span>
                                        </span>
                                    </span>
                                    <span className="schedule-chart-weekday" aria-hidden="true">{day.slice(0, 3)}</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                </figure>
            </div>
            <DayVisits
                visits={visibleVisits}
                allVisits={selectedVisits}
                weeklyMinutes={weeklyMinutes}
                selectedCities={selectedCities}
                showCleaners={showCleaners}
                date={selectedKey}
                assignments={assignments}
                onSaveAssignment={saveAssignment}
                skippedAssignments={result?.skipped}
                loading={customers === null}
                loadFailed={loadFailed}
                label={selectedDateLabel}
            />
        </section>
    );
}

export default ScheduleCalendar;
