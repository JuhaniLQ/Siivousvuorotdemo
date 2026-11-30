import { Fragment, useState } from "react";
import RegularCleanerPicker from "./RegularCleanerPicker.jsx";

const filterCities = ["Vantaa", "Helsinki", "Espoo"];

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

function CustomerList({ customers, onCustomerUpdated }) {
    const [search, setSearch] = useState("");
    const [selectedCities, setSelectedCities] = useState([]);
    const [expandedId, setExpandedId] = useState(null);
    const today = helsinkiDate.format(new Date());
    const searchTerms = search.toLocaleLowerCase().trim().split(/\s+/);
    const visibleCustomers = customers.filter(({ customerId, name, streetAddress, postalCode, city }) => {
        const matchesCity = selectedCities.length === 0
            || selectedCities.includes(city?.trim().toLocaleLowerCase());
        const text = [`#${customerId}`, name, streetAddress, postalCode, city].join(" ").toLocaleLowerCase();
        return matchesCity && searchTerms.every((term) => text.includes(term));
    });

    function toggleCity(city) {
        setSelectedCities((current) => current.includes(city)
            ? current.filter((selected) => selected !== city)
            : [...current, city]);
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
            <div className="d-flex flex-wrap gap-2 mb-3" role="group" aria-label="Filter by city">
                {filterCities.map((city) => {
                    const filter = city.toLocaleLowerCase();
                    const selected = selectedCities.includes(filter);
                    return (
                        <button
                            key={city}
                            type="button"
                            className={`btn btn-sm ${selected ? "btn-dark" : "btn-outline-dark"}`}
                            aria-pressed={selected}
                            onClick={() => toggleCity(filter)}
                        >
                            {city}
                        </button>
                    );
                })}
            </div>
            {visibleCustomers.length === 0 ? (
                <p className="text-body-secondary" role="status">No customers match.</p>
            ) : (
                <div className="table-responsive">
                    <table className="table align-middle mb-0">
                        <thead>
                            <tr>
                                <th scope="col">Customer</th>
                                <th scope="col">Area</th>
                                <th scope="col">Regular cleaning</th>
                                <th scope="col">Next extra visit</th>
                            </tr>
                        </thead>
                        <tbody>
                            {visibleCustomers.map((customer) => {
                                const { customerId, name, phone, streetAddress, postalCode, city } = customer;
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
                                                {regularStatus(customer.regularCleaning, today)}
                                                {customer.regularCleaning?.durationMinutes > 0 && (
                                                    <div className="text-body-secondary small">
                                                        Estimated time {formatDuration(customer.regularCleaning.durationMinutes)}
                                                    </div>
                                                )}
                                            </td>
                                            <td>{upcomingVisits.length ? formatDate(upcomingVisits[0].visitDate, today) : "—"}</td>
                                        </tr>
                                        <tr id={detailsId} hidden={!expanded}>
                                            <td colSpan={4} className="bg-body-tertiary px-3 py-3">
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
                                                    onCustomerUpdated={onCustomerUpdated}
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
