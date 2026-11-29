import { Fragment, useState } from "react";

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

function CustomerList({ customers }) {
    const [search, setSearch] = useState("");
    const [expandedId, setExpandedId] = useState(null);
    const today = helsinkiDate.format(new Date());
    const searchTerms = search.toLocaleLowerCase().trim().split(/\s+/);
    const visibleCustomers = customers.filter(({ customerId, name, streetAddress, postalCode, city }) => {
        const text = [`#${customerId}`, name, streetAddress, postalCode, city].join(" ").toLocaleLowerCase();
        return searchTerms.every((term) => text.includes(term));
    });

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
            {visibleCustomers.length === 0 ? (
                <p className="text-body-secondary" role="status">No customers match your search.</p>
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
                                    ["Regular cleaner", customer.regularEmployeeId == null ? null : `#${customer.regularEmployeeId}`],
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
                                            <td>{regularStatus(customer.regularCleaning, today)}</td>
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
                                                                        {formatDate(visit.visitDate, today)} at {visit.startTime.slice(0, 5)} · {visit.durationMinutes} min
                                                                    </li>
                                                                ))}
                                                            </ul>
                                                        ) : "—"}
                                                    </dd>
                                                </dl>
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
