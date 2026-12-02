import { useDirectoryRecords } from "../../api/useDirectoryRecords.js";
import "./EmployeeCards.css";

const transportModes = {
    CAR: "Car",
    PUBLIC_TRANSPORT: "Public transport",
    BICYCLE: "Bicycle",
    WALKING: "Walking",
};

const absenceDate = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });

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

function EmployeeCard({ employee }) {
    const locality = [employee.postalCode, employee.city].filter(Boolean).join(" ");
    const address = [employee.streetAddress, locality].filter(Boolean).join(", ");
    const fields = [
        ["Phone", employee.phone],
        ["Address", address],
        ["Transport mode", transportModes[employee.transportMode]],
    ];
    const absences = employee.absences ?? [];

    return (
        <li className="employee-card border rounded p-3">
            <h3 className="h5 d-flex align-items-baseline gap-2">
                <span className="text-body-secondary">#{employee.employeeId}</span>
                <span>{employee.name}</span>
            </h3>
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
                                {absences.map((absence) => <li key={absence.absenceId}>{formatAbsence(absence)}</li>)}
                            </ul>
                        ) : "—"}
                    </dd>
                </div>
            </dl>
        </li>
    );
}

function EmployeesPage() {
    const { records, failed } = useDirectoryRecords("employees");

    if (failed) {
        return <p className="mt-3 text-danger" role="alert">Couldn’t load employees. Check that the backend is running.</p>;
    }
    if (records === null) {
        return <p className="mt-3 text-body-secondary" role="status">Loading employees…</p>;
    }
    if (records.length === 0) {
        return <p className="mt-3 text-body-secondary">No employees yet.</p>;
    }

    return (
        <div className="mt-3">
            {groupEmployeesByCity(records).map(({ key, city, employees }) => (
                <section className="mb-4" key={key}>
                    <h2 className="h5 mb-0">{city || "City not set"}</h2>
                    <hr className="mt-1 mb-3" />
                    <ul className="employee-cards list-unstyled mb-0">
                        {employees.map((employee) => (
                            <EmployeeCard key={employee.employeeId} employee={employee} />
                        ))}
                    </ul>
                </section>
            ))}
        </div>
    );
}

export default EmployeesPage;
