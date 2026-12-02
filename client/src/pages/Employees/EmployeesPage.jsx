import { useState } from "react";
import { useDirectoryRecords } from "../../api/useDirectoryRecords.js";
import { matchesCityFilter } from "../../cityFilters.js";
import CityFilters from "../../components/CityFilters.jsx";
import EmployeeAbsenceForm from "./EmployeeAbsenceForm.jsx";
import "./EmployeeCards.css";

const transportModes = {
    CAR: "Car",
    PUBLIC_TRANSPORT: "Public transport",
    BICYCLE: "Bicycle",
    WALKING: "Walking",
};

const absenceDate = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });
const businessDate = new Intl.DateTimeFormat("sv-SE", { dateStyle: "short", timeZone: "Europe/Helsinki" });

function formatAbsence({ startDate, endDate }) {
    const start = new Date(`${startDate}T00:00:00Z`);
    const end = new Date(`${endDate}T00:00:00Z`);
    return absenceDate.formatRange(start, end);
}

function groupEmployeesByCity(records) {
    const groups = new Map();
    for (const record of records) {
        const city = record.city?.trim() ?? "";
        const key = city.toLocaleLowerCase("fi");
        if (!groups.has(key)) groups.set(key, { key, city, employees: [] });
        groups.get(key).employees.push(record);
    }
    return [...groups.values()].sort((a, b) =>
        Number(!a.city) - Number(!b.city) || a.city.localeCompare(b.city, "fi"));
}

function EmployeeCard({ employee, today, onAbsenceAdded }) {
    const [formOpen, setFormOpen] = useState(false);
    const [saved, setSaved] = useState(false);
    const formId = `employee-absence-${employee.employeeId}`;
    const locality = [employee.postalCode, employee.city].filter(Boolean).join(" ");
    const address = [employee.streetAddress, locality].filter(Boolean).join(", ");
    const fields = [
        ["Phone", employee.phone],
        ["Address", address],
        ["Transport mode", transportModes[employee.transportMode]],
    ];
    const absences = employee.absences ?? [];

    return (
        <li>
            <div className="employee-card border rounded p-3">
                <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-2">
                    <h3 className="h5 d-flex align-items-baseline gap-2">
                        <span className="text-body-secondary">#{employee.employeeId}</span>
                        <span>{employee.name}</span>
                    </h3>
                    {employee.unavailable ? (
                        <span className="badge text-bg-secondary">Unavailable</span>
                    ) : (
                        <button type="button" className="btn btn-sm btn-outline-dark" aria-expanded={formOpen}
                            aria-controls={formOpen ? formId : undefined} onClick={() => {
                                setSaved(false);
                                setFormOpen((current) => !current);
                            }}>Add absence</button>
                    )}
                </div>
                <dl className="mb-0">
                    {fields.map(([label, value]) => (
                        <div className="d-flex flex-wrap column-gap-2" key={label}>
                            <dt>{label}</dt>
                            <dd className="mb-0 text-break">{value || "—"}</dd>
                        </div>
                    ))}
                    <div className="d-flex flex-wrap column-gap-2">
                        <dt>Future absences</dt>
                        <dd className="mb-0">
                            {absences.length > 0 ? (
                                <ul className="list-unstyled mb-0">
                                    {absences.map((absence) => <li key={absence.absenceId}>{formatAbsence(absence)}{absence.reason && ` (${absence.reason})`}</li>)}
                                </ul>
                            ) : "—"}
                        </dd>
                    </div>
                </dl>
            </div>
            {formOpen && (
                <EmployeeAbsenceForm id={formId} employeeId={employee.employeeId} today={today}
                    onAdded={(absence) => {
                        onAbsenceAdded(absence);
                        setFormOpen(false);
                        setSaved(true);
                    }} onCancel={() => setFormOpen(false)} />
            )}
            {saved && <p className="small mt-2 mb-0" role="status">Absence added.</p>}
        </li>
    );
}

function EmployeesPage() {
    const { records, setRecords, failed } = useDirectoryRecords("employees");
    const [search, setSearch] = useState("");
    const [selectedCities, setSelectedCities] = useState([]);
    const today = businessDate.format(new Date());

    function addToList(absence) {
        if (absence.endDate < today) return;
        setRecords((current) => current.map((employee) => employee.employeeId !== absence.employeeId ? employee : {
            ...employee,
            absences: [
                ...(employee.absences ?? []).filter(({ startDate, endDate }) => endDate < absence.startDate || startDate > absence.endDate),
                absence,
            ].sort((a, b) => a.startDate.localeCompare(b.startDate) || a.absenceId - b.absenceId),
        }));
    }

    if (failed) {
        return <p className="mt-3 text-danger" role="alert">Couldn’t load employees. Check that the backend is running.</p>;
    }
    if (records === null) {
        return <p className="mt-3 text-body-secondary" role="status">Loading employees…</p>;
    }
    if (records.length === 0) {
        return <p className="mt-3 text-body-secondary">No employees yet.</p>;
    }

    const searchTerms = search.toLocaleLowerCase().trim().split(/\s+/);
    const visibleEmployees = records.filter(({ employeeId, name, streetAddress, postalCode, city }) => {
        const text = [`#${employeeId}`, name, streetAddress, postalCode, city].join(" ").toLocaleLowerCase();
        return matchesCityFilter(city, selectedCities) && searchTerms.every((term) => text.includes(term));
    });

    return (
        <div className="mt-3">
            <label htmlFor="employee-search" className="form-label">Search employees</label>
            <input id="employee-search" type="search" className="form-control mb-3"
                placeholder="Name, ID or address" value={search} onChange={(event) => setSearch(event.target.value)} />
            <CityFilters selectedCities={selectedCities} onChange={setSelectedCities} />
            {visibleEmployees.length === 0 && <p className="text-body-secondary" role="status">No employees match.</p>}
            {groupEmployeesByCity(visibleEmployees).map(({ key, city, employees }) => (
                <section className="mb-4" key={key}>
                    <h2 className="h5 mb-0">{city || "City not set"}</h2>
                    <hr className="mt-1 mb-3" />
                    <ul className="employee-cards list-unstyled mb-0">
                        {employees.map((employee) => (
                            <EmployeeCard key={employee.employeeId} employee={employee} today={today} onAbsenceAdded={addToList} />
                        ))}
                    </ul>
                </section>
            ))}
        </div>
    );
}

export default EmployeesPage;
