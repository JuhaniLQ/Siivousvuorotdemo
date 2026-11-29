import { useEffect, useState } from "react";
import DayVisits from "./DayVisits.jsx";
import { assignmentKey, loadDirectory, visitsOnDate } from "./scheduleData.js";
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
    const [customers, setCustomers] = useState(null);
    const [assignments, setAssignments] = useState(() => new Map());
    const [loadFailed, setLoadFailed] = useState(false);
    const weeks = calendarWeeks(date, view);
    const periodLabel = view === "month" ? monthLabel.format(date) : weekLabel.formatRange(weeks[0][0], weeks[0][6]);

    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;
        Promise.all([loadDirectory("customers", signal), loadDirectory("schedule/assignments", signal)]).then(([records, saved]) => {
            if (signal.aborted) return;
            setCustomers(records);
            setAssignments(new Map(saved.map(({ date, customerId, employeeId }) => [assignmentKey(date, customerId), employeeId])));
        }).catch(() => {
            if (!signal.aborted) setLoadFailed(true);
        });
        return () => controller.abort();
    }, []);

    async function saveAssignment(day, customerId, employeeId) {
        const response = await fetch(`/api/v1.0/schedule/assignments/${day}/${customerId}`, {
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
    }

    return (
        <section className="mt-3" aria-labelledby="calendar-period">
            <div className="schedule-calendar-toolbar d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                <h2 id="calendar-period" className="h5 mb-0" aria-live="polite">{periodLabel}</h2>
                <div className="d-flex flex-wrap gap-2">
                    <div className="btn-group btn-group-sm" role="group" aria-label="Calendar navigation">
                        <button type="button" className="btn btn-outline-dark" aria-label={`Previous ${view}`}
                            onClick={() => setDate((current) => shiftPeriod(current, view, -1))}>Previous</button>
                        <button type="button" className="btn btn-outline-dark"
                            onClick={() => {
                                setDate(new Date(`${todayKey}T00:00:00Z`));
                                setSelectedKey(todayKey);
                            }}>Today</button>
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
                                    const visits = visitsOnDate(customers ?? [], key);
                                    const allAssigned = visits.every(({ customer }) => assignments.has(assignmentKey(key, customer.customerId)));
                                    const visitColor = visits.length === 0 ? "" : allAssigned ? "bg-success text-white" : "bg-danger text-white";
                                    const visitLabel = visits.length === 0 ? "" : allAssigned ? ", all visits assigned" : ", visits need a cleaner";
                                    return (
                                        <td key={key} className={outsideMonth ? "bg-body-tertiary text-body-secondary" : undefined}>
                                            <button type="button" className={`schedule-day ${visitColor}`}
                                                aria-label={dayLabel.format(day) + visitLabel}
                                                aria-current={today ? "date" : undefined}
                                                aria-pressed={key === selectedKey}
                                                onClick={() => {
                                                    setDate(day);
                                                    setSelectedKey(key);
                                                }}>
                                                <time dateTime={key}
                                                    className={`schedule-day-number ${today ? "bg-dark text-white rounded-circle" : ""}`}>
                                                    {day.getUTCDate()}
                                                </time>
                                            </button>
                                        </td>
                                    );
                                })}
                            </tr>
                        ))}
                    </tbody>
                </table>
                <ul className="list-unstyled d-grid gap-2 mb-0" aria-label="Calendar legend">
                    {calendarLegend.map(([label, color]) => (
                        <li key={label} className="d-flex align-items-center gap-2">
                            <span className={"schedule-legend-swatch " + color} aria-hidden="true" />
                            {label}
                        </li>
                    ))}
                </ul>
            </div>
            <DayVisits
                visits={visitsOnDate(customers ?? [], selectedKey)}
                date={selectedKey}
                assignments={assignments}
                onSaveAssignment={saveAssignment}
                loading={customers === null}
                loadFailed={loadFailed}
                label={dayLabel.format(new Date(`${selectedKey}T00:00:00Z`))}
            />
        </section>
    );
}

export default ScheduleCalendar;
