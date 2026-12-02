import { Fragment, useEffect, useRef, useState } from "react";
import { matchesCityFilter } from "../cityFilters.js";
import { regularCleaningOn } from "../pages/Schedule/scheduleUtils.js";
import CityFilters from "./CityFilters.jsx";
import RegularCleanerPicker from "./RegularCleanerPicker.jsx";
import { scrollIntoViewIfNeeded } from "./scrollIntoViewIfNeeded.js";

const customerOrder = new Intl.Collator("fi", { sensitivity: "base", numeric: true });

const helsinkiDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Helsinki", dateStyle: "short" });
const shortDate = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "short", day: "numeric" });
const fullDate = new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC", month: "short", day: "numeric", year: "numeric",
});

function formatDate(date, today) {
    const formatter = date.slice(0, 4) === today.slice(0, 4) ? shortDate : fullDate;
    return formatter.format(new Date(`${date}T00:00:00Z`));
}

function regularStatus(regular, today) {
    if (!regular || regular.paused) {
        return "Currently not regularly cleaned";
    }
    const frequency = regular.repeatEveryWeeks === 1 ? "Every week" : `Every ${regular.repeatEveryWeeks} weeks`;
    const startLabel = regular.startsOn > today ? "starts" : "started";
    return `${frequency} · ${startLabel} ${formatDate(regular.startsOn, today)}`;
}

function formatDuration(minutes) {
    const hours = Math.floor(minutes / 60);
    const remainder = minutes % 60;
    return [hours ? `${hours} h` : "", remainder ? `${remainder} min` : ""].filter(Boolean).join(" ");
}

function compareCustomers(a, b, sort) {
    const { field, ascending } = sort;
    const idOrder = a.customerId - b.customerId;
    const order = field === "customerId" ? idOrder
        : customerOrder.compare(a[field]?.trim() ?? "", b[field]?.trim() ?? "");
    return order === 0 ? idOrder : ascending ? order : -order;
}

function CustomerList({ customers, employees, employeeLoadFailed, onCustomerUpdated }) {
    const [search, setSearch] = useState("");
    const [selectedCities, setSelectedCities] = useState([]);
    const [expandedId, setExpandedId] = useState(null);
    const householdHeading = useRef(null);
    const householdDetails = useRef(null);
    const [sort, setSort] = useState({ field: "name", ascending: true });
    const today = helsinkiDate.format(new Date());
    const cleanerNames = new Map((employees ?? []).map(({ employeeId, name }) => [employeeId, name]));
    const searchTerms = search.toLocaleLowerCase().trim().split(/\s+/);
    const visibleCustomers = customers.filter(({ customerId, name, streetAddress, postalCode, city }) => {
        const text = [`#${customerId}`, name, streetAddress, postalCode, city].join(" ").toLocaleLowerCase();
        return matchesCityFilter(city, selectedCities) && searchTerms.every((term) => text.includes(term));
    }).sort((a, b) => compareCustomers(a, b, sort));

    useEffect(() => {
        if (expandedId === null) return;
        scrollIntoViewIfNeeded(householdHeading.current, householdDetails.current);
    }, [expandedId]);

    function sortHeading(field, label, sortLabel) {
        const active = sort.field === field;
        const direction = sort.ascending ? "ascending" : "descending";
        const icon = active ? (sort.ascending ? "arrow-up" : "arrow-down") : "arrow-down-up";

        return (
            <button type="button" className="btn btn-link p-0 text-body text-decoration-none fw-bold text-nowrap"
                aria-pressed={active}
                aria-label={active ? `Sort by ${sortLabel}, ${direction}` : `Sort by ${sortLabel}`}
                onClick={() => setSort((current) => ({
                    field,
                    ascending: current.field !== field || !current.ascending,
                }))}>
                {label} <i className={`bi bi-${icon} ${active ? "" : "text-body-secondary"}`} aria-hidden="true" />
            </button>
        );
    }

    return (
        <div className="mt-3">
            <label htmlFor="customer-search" className="form-label">Search customers</label>
            <input
                id="customer-search"
                type="search"
                className="form-control mb-3"
                placeholder="Name, ID or address"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
            />
            <CityFilters selectedCities={selectedCities} onChange={setSelectedCities} />
            {visibleCustomers.length === 0 ? (
                <p className="text-body-secondary" role="status">No customers match.</p>
            ) : (
                <div className="table-responsive">
                    <table className="table align-middle mb-0">
                        <thead>
                            <tr>
                                <th scope="col">
                                    <div className="d-flex gap-2">
                                        {sortHeading("customerId", "#Id", "customer ID")}
                                        {sortHeading("name", "Customer", "customer name")}
                                    </div>
                                </th>
                                <th scope="col">{sortHeading("city", "Area", "area")}</th>
                                <th scope="col">Regular cleaning</th>
                                <th scope="col">Regular cleaner</th>
                                <th scope="col">Next extra visit</th>
                            </tr>
                        </thead>
                        <tbody>
                            {visibleCustomers.map((customer) => {
                                const { customerId, name, phone, streetAddress, postalCode, city } = customer;
                                const regularCleaning = regularCleaningOn(customer, today) ?? customer.regularCleaning;
                                const cleanerId = customer.regularEmployeeId;
                                const cleanerName = cleanerId == null ? "—" : cleanerNames.get(cleanerId) ?? `#${cleanerId}`;
                                const expanded = expandedId === customerId;
                                const detailsId = `customer-details-${customerId}`;
                                const upcomingVisits = (customer.extraVisits ?? [])
                                    .filter((visit) => visit.visitDate >= today);
                                const details = [
                                    ["Phone", phone],
                                    ["Address", `${streetAddress}, ${postalCode} ${city}`],
                                    ["Cleaning instructions", customer.cleaningInstructions],
                                ];

                                return (
                                    <Fragment key={customerId}>
                                        <tr>
                                            <th scope="row">
                                                <button
                                                    ref={expanded ? householdHeading : null}
                                                    type="button"
                                                    className="btn btn-link text-body p-0 text-start text-decoration-none fw-semibold"
                                                    aria-expanded={expanded}
                                                    aria-controls={detailsId}
                                                    onClick={() => setExpandedId(expanded ? null : customerId)}
                                                >
                                                    <i className={`bi bi-chevron-${expanded ? "down" : "right"} me-2`} aria-hidden="true" />
                                                    <span className="text-body-secondary me-2">#{customerId}</span>
                                                    {name}
                                                </button>
                                            </th>
                                            <td>{city}</td>
                                            <td>
                                                {regularStatus(regularCleaning, today)}
                                                {regularCleaning?.durationMinutes > 0 && (
                                                    <div className="text-body-secondary small">
                                                        Estimated time {formatDuration(regularCleaning.durationMinutes)}
                                                    </div>
                                                )}
                                            </td>
                                            <td>{cleanerName}</td>
                                            <td>{upcomingVisits.length ? formatDate(upcomingVisits[0].visitDate, today) : "—"}</td>
                                        </tr>
                                        <tr ref={expanded ? householdDetails : null} id={detailsId} hidden={!expanded}>
                                            <td colSpan={5} className="bg-body-tertiary px-3 py-3">
                                                <dl className="mb-0">
                                                    {details.map(([label, value]) => (
                                                        <div className="d-flex flex-wrap column-gap-2" key={label}>
                                                            <dt>{label}</dt>
                                                            <dd className="mb-0 text-break">{value || "—"}</dd>
                                                        </div>
                                                    ))}
                                                    <dt className="mt-2">Upcoming extra visits</dt>
                                                    <dd className="mb-0">
                                                        {upcomingVisits.length ? (
                                                            <ul className="mb-0">
                                                                {upcomingVisits.map((visit) => (
                                                                    <li key={visit.visitId}>
                                                                        {formatDate(visit.visitDate, today)} · {visit.durationMinutes} min
                                                                    </li>
                                                                ))}
                                                            </ul>
                                                        ) : "—"}
                                                    </dd>
                                                </dl>
                                                {expanded && <RegularCleanerPicker
                                                    customer={customer}
                                                    employees={employees}
                                                    loadFailed={employeeLoadFailed}
                                                    onCustomerUpdated={onCustomerUpdated}
                                                    scrollTarget={householdHeading}
                                                />}
                                            </td>
                                        </tr>
                                    </Fragment>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}

export default CustomerList;
