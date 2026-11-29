import { useEffect, useState } from "react";
import "./DirectoryList.css";

const transportModes = {
    CAR: "Car",
    PUBLIC_TRANSPORT: "Public transport",
    BICYCLE: "Bicycle",
    WALKING: "Walking",
};

const helsinkiDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Helsinki", dateStyle: "short" });
const shortDate = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "short", day: "numeric" });
const fullDate = new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC", month: "short", day: "numeric", year: "numeric",
});
const dateList = new Intl.ListFormat("en");

function formatDate(date, today) {
    const formatter = date.slice(0, 4) === today.slice(0, 4) ? shortDate : fullDate;
    return formatter.format(new Date(`${date}T00:00:00Z`));
}

function customerCleaningDetails(record) {
    const today = helsinkiDate.format(new Date());
    const regular = record.regularCleaning;
    let regularStatus = "Currently not regularly cleaned";
    if (regular && !regular.paused) {
        const frequency = regular.repeatEveryWeeks === 1 ? "Every week" : `Every ${regular.repeatEveryWeeks} weeks`;
        const startLabel = regular.startsOn > today ? "starts" : "started";
        regularStatus = `${frequency} · ${startLabel} ${formatDate(regular.startsOn, today)}`;
    }

    const fields = [["Regular cleaning", regularStatus]];
    const dates = (record.extraVisits ?? [])
        .map((visit) => visit.visitDate)
        .filter((date) => date >= today);
    if (dates.length > 0) {
        fields.push(["Extra visits booked for", dateList.format(dates.map((date) => formatDate(date, today)))]);
    }
    return fields;
}

const directories = {
    employees: {
        idField: "employeeId",
        details: (record) => [["Transport mode", transportModes[record.transportMode]]],
    },
    customers: {
        idField: "customerId",
        details: (record) => [
            ["Regular cleaner", record.regularEmployeeId == null ? null : `#${record.regularEmployeeId}`],
            ["Cleaning instructions", record.cleaningInstructions],
            ...customerCleaningDetails(record),
        ],
    },
};

function DirectoryList({ directory }) {
    const [records, setRecords] = useState(null);
    const [failed, setFailed] = useState(false);
    const { idField, details } = directories[directory];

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

    return (
        <ul className="directory-list list-unstyled mt-3">
            {records.map((record) => {
                const id = record[idField];
                const locality = [record.postalCode, record.city].filter(Boolean).join(" ");
                const address = [record.streetAddress, locality].filter(Boolean).join(", ");
                const fields = [["Phone", record.phone], ["Address", address], ...details(record)];

                return (
                    <li className="directory-card border rounded p-3" key={id}>
                        <h2 className="h5 d-flex align-items-baseline gap-2">
                            <span className="text-body-secondary">#{id}</span>
                            <span>{record.name}</span>
                        </h2>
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
            })}
        </ul>
    );
}

export default DirectoryList;
