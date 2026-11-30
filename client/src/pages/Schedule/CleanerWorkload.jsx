import { useState } from "react";
import { dailyCustomerLimit, dailyMinutesLimit, formatMinutes } from "./scheduleData.js";

function compareWorkload(a, b, sort) {
    const byId = a.employeeId - b.employeeId;
    if (sort === null) return byId;
    const difference = a[sort.field] - b[sort.field];
    return (sort.ascending ? difference : -difference) || byId;
}

function CleanerWorkload({ employees, workloads, weeklyMinutes, citiesFiltered, loadFailed }) {
    const [sort, setSort] = useState(null);

    if (loadFailed) return <p className="text-danger" role="alert">Couldn’t load cleaners.</p>;
    if (employees === null) return <p role="status">Loading cleaners…</p>;
    if (employees.length === 0) return <p>{citiesFiltered ? "No cleaners match the selected cities." : "No cleaners yet."}</p>;

    const rows = employees.map(({ employeeId, name }) => ({
        employeeId,
        name,
        day: workloads.get(employeeId)?.minutes ?? 0,
        week: weeklyMinutes.get(employeeId) ?? 0,
        customers: workloads.get(employeeId)?.customers ?? 0,
    })).sort((a, b) => compareWorkload(a, b, sort));

    function sortHeader(field, label) {
        const active = sort?.field === field;
        const ascending = sort?.ascending;
        const icon = active ? (ascending ? "arrow-up" : "arrow-down") : "arrow-down-up";
        return (
            <th scope="col" aria-sort={active ? (ascending ? "ascending" : "descending") : undefined}>
                <button type="button" className="btn btn-link p-0 text-body text-decoration-none fw-bold text-start"
                    onClick={() => setSort((current) => ({
                        field,
                        ascending: current?.field !== field || !current.ascending,
                    }))}>
                    {label} <i className={`bi bi-${icon} ${active ? "" : "text-body-secondary"}`} aria-hidden="true" />
                </button>
            </th>
        );
    }

    return (
        <div className="table-responsive">
            <table className="table align-middle" aria-labelledby="day-visits-heading">
                <thead>
                    <tr>
                        <th scope="col">Cleaner</th>
                        {sortHeader("day", "Assigned time (day)")}
                        {sortHeader("week", "Assigned time (week)")}
                        <th scope="col">Assigned customers</th>
                    </tr>
                </thead>
                <tbody>
                    {rows.map(({ employeeId, name, day, week, customers }) => (
                        <tr key={employeeId}>
                            <th scope="row"><span className="text-body-secondary me-2">#{employeeId}</span>{name}</th>
                            <td>{formatMinutes(day)} / {formatMinutes(dailyMinutesLimit)}</td>
                            <td>{formatMinutes(week)}</td>
                            <td>{customers} / {dailyCustomerLimit}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

export default CleanerWorkload;
