import { useState } from "react";

const cleanerOrder = new Intl.Collator("fi");
const normalize = (value) => value?.trim().toLocaleLowerCase() ?? "";

function CleanerSelectionForm({ customer, employees, loadFailed, assignedId, suggestedId, emptyLabel, onSave, onCancel, renderDetails }) {
    const [search, setSearch] = useState("");
    const [selectedId, setSelectedId] = useState(assignedId ?? suggestedId ?? null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const searchTerms = normalize(search).split(/\s+/);
    const matches = (employees ?? []).filter(({ name, city, employeeId }) => {
        const text = normalize(`${name} ${city ?? ""} #${employeeId}`);
        return searchTerms.every((term) => text.includes(term));
    }).sort((a, b) => cleanerOrder.compare(a.name, b.name) || a.employeeId - b.employeeId);
    const customerCity = normalize(customer.city);
    const sameCity = matches.filter((employee) => normalize(employee.city) === customerCity);
    const otherCities = matches.filter((employee) => normalize(employee.city) !== customerCity);
    const searchId = `cleaner-search-${customer.customerId}`;
    const radioGroup = `cleaner-${customer.customerId}`;

    async function save(event) {
        event.preventDefault();
        if (saving || !employees || selectedId === assignedId) return;
        setSaving(true);
        setError("");
        try {
            await onSave(selectedId);
        } catch (failure) {
            setError(failure.message || "Couldn’t save the cleaner. Try again.");
        } finally {
            setSaving(false);
        }
    }

    function employeeOption(employee) {
        return (
            <label className="d-flex align-items-baseline gap-2 py-1" key={employee.employeeId}>
                <input type="radio" name={radioGroup} checked={selectedId === employee.employeeId}
                    onChange={() => setSelectedId(employee.employeeId)} />
                <span>
                    {employee.name} · {employee.city || "City not set"}{" "}
                    <span className="text-body-secondary">#{employee.employeeId}</span>
                    {employee.employeeId === suggestedId && <span className="text-body-secondary"> · Regular cleaner</span>}
                    {renderDetails?.(employee)}
                </span>
            </label>
        );
    }

    return (
        <form className="mt-2" onSubmit={save}>
            {loadFailed && <p className="text-danger" role="alert">Couldn’t load cleaners.</p>}
            {!employees && !loadFailed && <p role="status">Loading cleaners…</p>}
            {employees && (
                <>
                    <label htmlFor={searchId} className="form-label">Search cleaners</label>
                    <input id={searchId} type="search" className="form-control mb-2"
                        placeholder="Name, city or ID" value={search} disabled={saving}
                        onChange={(event) => setSearch(event.target.value)} />
                </>
            )}
            <div className="d-flex gap-2 mb-2">
                <button type="submit" className="btn btn-sm btn-dark"
                    disabled={!employees || saving || selectedId === assignedId}>{saving ? "Saving…" : "Save"}</button>
                <button type="button" className="btn btn-sm btn-outline-dark"
                    disabled={saving} onClick={onCancel}>Cancel</button>
            </div>
            {error && <p className="text-danger mb-2" role="alert">{error}</p>}
            {employees && (
                <fieldset disabled={saving}>
                    <label className="d-flex align-items-baseline gap-2 py-1">
                        <input type="radio" name={radioGroup} checked={selectedId == null}
                            onChange={() => setSelectedId(null)} />
                        {emptyLabel}
                    </label>
                    <div className="overflow-auto px-2 mt-2" style={{ maxHeight: "14rem", overscrollBehavior: "contain" }}>
                        {sameCity.length > 0 && (
                            <div>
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
                        {matches.length === 0 && <p className="mb-0 text-body-secondary">No cleaners match.</p>}
                    </div>
                </fieldset>
            )}
        </form>
    );
}

export default CleanerSelectionForm;
