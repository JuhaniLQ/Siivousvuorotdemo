import { useEffect, useState } from "react";

const cleanerOrder = new Intl.Collator("fi");
const normalize = (value) => value?.trim().toLocaleLowerCase() ?? "";

function RegularCleanerPicker({ customer, onCustomerUpdated }) {
    const [employees, setEmployees] = useState(null);
    const [loadFailed, setLoadFailed] = useState(false);
    const [editing, setEditing] = useState(false);
    const [search, setSearch] = useState("");
    const [selectedId, setSelectedId] = useState(customer.regularEmployeeId);
    const [saving, setSaving] = useState(false);
    const [saveFailed, setSaveFailed] = useState(false);

    useEffect(() => {
        const controller = new AbortController();
        fetch("/api/v1.0/employees", { signal: controller.signal })
            .then((response) => {
                if (!response.ok) throw new Error("Could not load employees");
                return response.json();
            })
            .then((data) => {
                if (!Array.isArray(data)) throw new Error("Expected an employee list");
                setEmployees(data.sort((a, b) => cleanerOrder.compare(a.name, b.name) || a.employeeId - b.employeeId));
            })
            .catch(() => {
                if (!controller.signal.aborted) setLoadFailed(true);
            });
        return () => controller.abort();
    }, []);

    const assignedId = customer.regularEmployeeId;
    const assigned = employees?.find((employee) => employee.employeeId === assignedId);
    const assignedLabel = assigned?.name ?? (assignedId == null ? "No regular cleaner" : `#${assignedId}`);
    const searchTerms = normalize(search).split(/\s+/);
    const matches = (employees ?? []).filter(({ name, city, employeeId }) => {
        const text = normalize(`${name} ${city ?? ""} #${employeeId}`);
        return searchTerms.every((term) => text.includes(term));
    });
    const customerCity = normalize(customer.city);
    const sameCity = matches.filter((employee) => normalize(employee.city) === customerCity);
    const otherCities = matches.filter((employee) => normalize(employee.city) !== customerCity);
    const searchId = `cleaner-search-${customer.customerId}`;
    const radioGroup = `regular-cleaner-${customer.customerId}`;

    async function saveCleaner(event) {
        event.preventDefault();
        setSaving(true);
        setSaveFailed(false);
        try {
            const response = await fetch(`/api/v1.0/customers/${customer.customerId}/regular-cleaner`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ regularEmployeeId: selectedId }),
            });
            if (!response.ok) throw new Error("Could not update regular cleaner");
            onCustomerUpdated(await response.json());
            setEditing(false);
        } catch {
            setSaveFailed(true);
        } finally {
            setSaving(false);
        }
    }

    function employeeOption(employee) {
        return (
            <label className="d-flex align-items-baseline gap-2 py-1" key={employee.employeeId}>
                <input
                    type="radio"
                    name={radioGroup}
                    checked={selectedId === employee.employeeId}
                    onChange={() => setSelectedId(employee.employeeId)}
                />
                <span>{employee.name} · {employee.city || "City not set"} <span className="text-body-secondary">#{employee.employeeId}</span></span>
            </label>
        );
    }

    return (
        <section className="mt-3" aria-label="Regular cleaner">
            <div className="d-flex flex-wrap align-items-center gap-2">
                <strong>Regular cleaner</strong>
                <span>{assignedLabel}</span>
                {!editing && (
                    <button type="button" className="btn btn-sm btn-outline-dark" onClick={() => {
                        setSelectedId(assignedId);
                        setSearch("");
                        setSaveFailed(false);
                        setEditing(true);
                    }}>Change</button>
                )}
            </div>
            {editing && (
                <form className="mt-2" onSubmit={saveCleaner}>
                    {loadFailed && <p className="text-danger" role="alert">Couldn’t load cleaners.</p>}
                    {!employees && !loadFailed && <p role="status">Loading cleaners…</p>}
                    {employees && (
                        <fieldset disabled={saving}>
                            <label htmlFor={searchId} className="form-label">Search cleaners</label>
                            <input id={searchId} type="search" className="form-control mb-2"
                                placeholder="Name, city or ID" value={search}
                                onChange={(event) => setSearch(event.target.value)} />
                            <label className="d-flex align-items-baseline gap-2 py-1">
                                <input type="radio" name={radioGroup} checked={selectedId == null}
                                    onChange={() => setSelectedId(null)} />
                                No regular cleaner
                            </label>
                            {sameCity.length > 0 && (
                                <div className="mt-2">
                                    <strong>Same city</strong>
                                    {sameCity.map(employeeOption)}
                                </div>
                            )}
                            {otherCities.length > 0 && (
                                <div>
                                    <hr className="my-2" />
                                    <strong>Other cities</strong>
                                    {otherCities.map(employeeOption)}
                                </div>
                            )}
                            {matches.length === 0 && <p className="mt-2 mb-0 text-body-secondary">No cleaners match.</p>}
                        </fieldset>
                    )}
                    <div className="d-flex gap-2 mt-2">
                        <button type="submit" className="btn btn-sm btn-dark"
                            disabled={!employees || saving || selectedId === assignedId}>{saving ? "Saving…" : "Save"}</button>
                        <button type="button" className="btn btn-sm btn-outline-dark"
                            disabled={saving} onClick={() => setEditing(false)}>Cancel</button>
                    </div>
                    {saveFailed && <p className="text-danger mt-2 mb-0" role="alert">Couldn’t save the regular cleaner. Try again.</p>}
                </form>
            )}
        </section>
    );
}

export default RegularCleanerPicker;
