import { Fragment, useEffect, useState } from "react";
import { matchesCityFilter } from "../../cityFilters.js";
import CleanerSelectionForm from "../../components/CleanerSelectionForm.jsx";
import CleanerWorkload from "./CleanerWorkload.jsx";
import {
    assignmentKey, dailyCustomerLimit, dailyMinutesLimit, formatMinutes,
    loadDirectory, projectedWorkload, workloadByCleaner,
} from "./scheduleData.js";

function ProjectedCleanerWorkload({ visit, workload, alreadyAssigned }) {
    const { addedMinutes, addedCustomers, minutes, customers } = projectedWorkload(visit, workload, alreadyAssigned);
    const overTime = minutes > dailyMinutesLimit;
    const overCustomers = customers > dailyCustomerLimit;

    return (
        <span className="d-flex flex-wrap column-gap-3 small text-body-secondary">
            {alreadyAssigned && <span>Already assigned</span>}
            <span>
                {!alreadyAssigned && `+${formatMinutes(addedMinutes)} → `}
                <strong className={overTime ? "text-danger" : undefined}>{formatMinutes(minutes)} / {formatMinutes(dailyMinutesLimit)}</strong>
                {overTime && <span className="visually-hidden">, over daily time limit</span>}
            </span>
            <span>
                {!alreadyAssigned && `+${addedCustomers} customer → `}
                <strong className={overCustomers ? "text-danger" : undefined}>{customers} / {dailyCustomerLimit} customers</strong>
                {overCustomers && <span className="visually-hidden">, over daily customer limit</span>}
            </span>
        </span>
    );
}

function DayVisits({ date, visits, allVisits, weeklyMinutes, selectedCities, assignments, onSaveAssignment, skippedAssignments, loading, loadFailed, label, showCleaners }) {
    const [employees, setEmployees] = useState(null);
    const [employeeLoadFailed, setEmployeeLoadFailed] = useState(false);
    const [expandedKey, setExpandedKey] = useState(null);

    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;

        loadDirectory("employees", signal).then((records) => {
            if (!signal.aborted) setEmployees(records);
        }).catch(() => {
            if (!signal.aborted) setEmployeeLoadFailed(true);
        });

        return () => controller.abort();
    }, []);

    const cleanerNames = new Map((employees ?? []).map(({ employeeId, name }) => [employeeId, name]));
    const workloads = workloadByCleaner(allVisits, date, assignments);
    const citiesFiltered = selectedCities.length > 0;
    return (
        <section className="mt-4" id="selected-day-details" aria-labelledby="day-visits-heading">
            <h2 id="day-visits-heading" className="h4">{showCleaners ? "Cleaner workload on" : "Visits on"} {label}</h2>
            {loadFailed && <p className="text-danger" role="alert">Couldn’t load visits. Check that the backend is running.</p>}
            {!loadFailed && loading && <p role="status">Loading visits…</p>}
            {showCleaners && !loading && !loadFailed && (
                <CleanerWorkload employees={employees?.filter(({ city }) => matchesCityFilter(city, selectedCities)) ?? null}
                    workloads={workloads} weeklyMinutes={weeklyMinutes}
                    citiesFiltered={citiesFiltered} loadFailed={employeeLoadFailed} />
            )}
            {!showCleaners && !loading && !loadFailed && visits.length === 0 && (
                <p>{citiesFiltered ? "No visits match the selected cities." : "No visits scheduled."}</p>
            )}
            {!showCleaners && visits.length > 0 && (
                <div className="table-responsive">
                    <table className="table align-middle" aria-labelledby="day-visits-heading">
                        <thead>
                            <tr>
                                <th scope="col">Customer</th>
                                <th scope="col">Address</th>
                                <th scope="col">Regular cleaner</th>
                                <th scope="col">Visits</th>
                                <th scope="col">Assigned cleaner</th>
                            </tr>
                        </thead>
                        <tbody>
                            {visits.map((visit) => {
                                const { customer, regular, extras } = visit;
                                const { customerId, name, streetAddress, postalCode, city, regularEmployeeId } = customer;
                                const cleaner = regularEmployeeId == null ? "—"
                                    : cleanerNames.get(regularEmployeeId) ?? `#${regularEmployeeId}`;
                                const interval = customer.regularCleaning?.repeatEveryWeeks;
                                const key = assignmentKey(date, customerId);
                                const assignedId = assignments.get(key) ?? null;
                                const expanded = expandedKey === key;
                                const editorId = `visit-cleaner-${customerId}`;

                                return (
                                    <Fragment key={key}>
                                        <tr className={assignedId === null ? "table-danger" : undefined}>
                                            <th scope="row">
                                                <button type="button"
                                                    className="btn btn-link text-body p-0 text-start text-decoration-none fw-semibold"
                                                    aria-expanded={expanded} aria-controls={expanded ? editorId : undefined}
                                                    onClick={() => setExpandedKey(expanded ? null : key)}>
                                                    <i className={`bi bi-chevron-${expanded ? "down" : "right"} me-2`} aria-hidden="true" />
                                                    <span className="text-body-secondary me-2">#{customerId}</span>{name}
                                                </button>
                                            </th>
                                            <td>{streetAddress}, {postalCode} {city}</td>
                                            <td>{cleaner}</td>
                                            <td>
                                                {regular && (
                                                    <div>
                                                        {interval === 1 ? "Every week" : `Every ${interval} weeks`}
                                                        {" · "}{customer.regularCleaning.durationMinutes} min
                                                    </div>
                                                )}
                                                {extras.map((visit) => (
                                                    <div key={visit.visitId}>
                                                        Extra visit · {visit.durationMinutes} min
                                                    </div>
                                                ))}
                                            </td>
                                            <td>
                                                {assignedId === null ? "Needs a cleaner" : cleanerNames.get(assignedId) ?? `#${assignedId}`}
                                                {assignedId === null && skippedAssignments?.has(customerId) && (
                                                    <div className="small">{skippedAssignments.get(customerId)}</div>
                                                )}
                                            </td>
                                        </tr>
                                        {expanded && (
                                            <tr id={editorId}>
                                                <td colSpan={5} className="bg-body-tertiary px-3 pb-3">
                                                    <CleanerSelectionForm
                                                        customer={customer}
                                                        employees={employees}
                                                        loadFailed={employeeLoadFailed}
                                                        assignedId={assignedId}
                                                        suggestedId={regularEmployeeId}
                                                        assignedMinutes={(employeeId) => workloads.get(employeeId)?.minutes ?? 0}
                                                        emptyLabel="No cleaner assigned"
                                                        renderDetails={({ employeeId }) => (
                                                            <ProjectedCleanerWorkload visit={visit} workload={workloads.get(employeeId)}
                                                                alreadyAssigned={employeeId === assignedId} />
                                                        )}
                                                        onCancel={() => setExpandedKey(null)}
                                                        onSave={async (employeeId) => {
                                                            await onSaveAssignment(date, customerId, employeeId);
                                                            setExpandedKey((current) => current === key ? null : current);
                                                        }}
                                                    />
                                                </td>
                                            </tr>
                                        )}
                                    </Fragment>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    );
}

export default DayVisits;
