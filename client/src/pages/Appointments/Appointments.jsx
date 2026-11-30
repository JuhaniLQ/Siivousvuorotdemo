import { useEffect, useState } from "react";
import { loadDirectory } from "../Schedule/scheduleData.js";
import { ExtraBookings, RegularBookingForm } from "./BookingForms.jsx";

const businessDate = new Intl.DateTimeFormat("sv-SE", { dateStyle: "short", timeZone: "Europe/Helsinki" });
const displayDate = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });

function formatDate(date) {
    return displayDate.format(new Date(`${date}T00:00:00Z`));
}

function nextVisit(customer, today) {
    const regular = customer.regularCleaning;
    let next = null;
    if (regular && !regular.paused) {
        const start = Date.parse(`${regular.startsOn}T00:00:00Z`);
        const target = Date.parse(`${today}T00:00:00Z`);
        const interval = regular.repeatEveryWeeks * 7 * 24 * 60 * 60 * 1000;
        const cycles = Math.max(0, Math.ceil((target - start) / interval));
        next = new Date(start + cycles * interval).toISOString().slice(0, 10);
    }
    for (const { visitDate } of customer.extraVisits ?? []) {
        if (visitDate >= today && (next === null || visitDate < next)) next = visitDate;
    }
    return next;
}

function Appointments() {
    const [customers, setCustomers] = useState(null);
    const [loadFailed, setLoadFailed] = useState(false);
    const [search, setSearch] = useState("");
    const [selectedId, setSelectedId] = useState(null);
    const today = businessDate.format(new Date());
    const selected = customers?.find(({ customerId }) => customerId === selectedId);
    const terms = search.trim().toLocaleLowerCase().split(/\s+/);
    const visible = customers?.filter(({ customerId, name, streetAddress, city }) => {
        const text = `#${customerId} ${name} ${streetAddress} ${city}`.toLocaleLowerCase();
        return terms.every((term) => text.includes(term));
    });

    useEffect(() => {
        const controller = new AbortController();
        loadDirectory("customers", controller.signal).then((records) => {
            if (!controller.signal.aborted) setCustomers(records);
        }).catch(() => {
            if (!controller.signal.aborted) setLoadFailed(true);
        });
        return () => controller.abort();
    }, []);

    function updateCustomer(customerId, update) {
        setCustomers((current) => current.map((customer) => customer.customerId === customerId ? update(customer) : customer));
    }

    if (loadFailed) return <p className="mt-3 text-danger" role="alert">Couldn’t load customers.</p>;
    if (customers === null) return <p className="mt-3" role="status">Loading customers…</p>;
    if (customers.length === 0) return <p className="mt-3">Add a customer before booking a visit.</p>;

    return (
        <div className="row g-4 mt-1">
            <div className="col-lg-4">
                <label htmlFor="appointment-customer-search" className="form-label">Find a customer</label>
                <input id="appointment-customer-search" type="search" className="form-control mb-2"
                    placeholder="Name, ID or address" value={search} onChange={(event) => setSearch(event.target.value)} />
                <div className="list-group overflow-auto" style={{ maxHeight: "24rem" }}>
                    {visible.map((customer) => {
                        const date = nextVisit(customer, today);
                        const active = customer.customerId === selectedId;
                        return (
                            <button type="button" key={customer.customerId}
                                className={`list-group-item list-group-item-action ${active ? "list-group-item-dark" : ""}`}
                                aria-pressed={active} onClick={() => setSelectedId(customer.customerId)}>
                                <span className="fw-semibold">#{customer.customerId} {customer.name}</span>
                                <span className="d-block small text-body-secondary">
                                    {date ? `Next visit ${formatDate(date)}` : "No upcoming visits"}
                                </span>
                            </button>
                        );
                    })}
                </div>
                {visible.length === 0 && <p role="status">No customers match.</p>}
            </div>
            <div className="col-lg-8">
                {selected ? (
                    <div key={selected.customerId}>
                        <h2 className="h4 mb-1">#{selected.customerId} {selected.name}</h2>
                        <p className="text-body-secondary">{selected.streetAddress}, {selected.postalCode} {selected.city}</p>
                        <RegularBookingForm customer={selected} today={today} onUpdate={updateCustomer} />
                        <ExtraBookings customer={selected} today={today} onUpdate={updateCustomer} formatDate={formatDate} />
                    </div>
                ) : <p>Select a customer to manage their bookings.</p>}
            </div>
        </div>
    );
}

export default Appointments;
