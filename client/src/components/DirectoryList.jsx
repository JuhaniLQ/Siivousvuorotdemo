import { useEffect, useState } from "react";
import CustomerList from "./CustomerList.jsx";
import "./DirectoryList.css";

const transportModes = {
    CAR: "Car",
    PUBLIC_TRANSPORT: "Public transport",
    BICYCLE: "Bicycle",
    WALKING: "Walking",
};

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

    return (
        <li className="directory-card border rounded p-3">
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
            </dl>
        </li>
    );
}

function DirectoryList({ directory }) {
    const [records, setRecords] = useState(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        const controller = new AbortController();

        async function loadRecords() {
            try {
                const response = await fetch(`/api/v1.0/${directory}`, { signal: controller.signal });
                if (!response.ok) {
                    throw new Error(`Request failed (${response.status})`);
                }
                const entries = await response.json();
                if (!Array.isArray(entries)) {
                    throw new Error("Expected a list of records");
                }
                if (!controller.signal.aborted) {
                    setRecords(entries);
                }
            } catch {
                if (!controller.signal.aborted) {
                    setFailed(true);
                }
            }
        }

        loadRecords();
        return () => controller.abort();
    }, [directory]);

    if (failed) {
        return <p className="mt-3 text-danger" role="alert">Couldn’t load {directory}. Check that the backend is running.</p>;
    }
    if (records === null) {
        return <p className="mt-3 text-body-secondary" role="status">Loading {directory}…</p>;
    }
    if (records.length === 0) {
        return <p className="mt-3 text-body-secondary">No {directory} yet.</p>;
    }
    if (directory === "customers") {
        return <CustomerList customers={records} onCustomerUpdated={(updated) => {
            setRecords((current) => current.map((customer) =>
                customer.customerId === updated.customerId ? updated : customer));
        }} />;
    }

    return (
        <div className="mt-3">
            {groupEmployeesByCity(records).map(({ key, city, employees }) => (
                <section className="mb-4" key={key}>
                    <h2 className="h5 mb-0">{city || "City not set"}</h2>
                    <hr className="mt-1 mb-3" />
                    <ul className="directory-list list-unstyled mb-0">
                        {employees.map((employee) => (
                            <EmployeeCard key={employee.employeeId} employee={employee} />
                        ))}
                    </ul>
                </section>
            ))}
        </div>
    );
}

export default DirectoryList;
