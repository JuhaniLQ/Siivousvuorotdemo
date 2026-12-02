import { useState } from "react";
import { apiUrl } from "../../api/apiUrl.js";
import { nextDateForPlan } from "../Schedule/scheduleUtils.js";

async function changeBooking(path, method, data) {
    const response = await fetch(apiUrl(`customers/${path}`), {
        method,
        headers: data ? { "Content-Type": "application/json" } : undefined,
        body: data ? JSON.stringify(data) : undefined,
    });
    if (!response.ok) {
        const error = await response.json().catch(() => null);
        throw new Error(error?.detail ?? error?.message ?? "Couldn’t save the booking. Try again.");
    }
    return response.status === 204 ? null : response.json();
}

export function RegularBookingForm({ customer, today, onUpdate }) {
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const regular = customer.regularCleaning;
    const [effectiveFrom, setEffectiveFrom] = useState(() => regular?.effectiveFrom > today ? regular.effectiveFrom : today);
    const [startsOn, setStartsOn] = useState(() => nextDateForPlan(regular, effectiveFrom));

    async function save(event) {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        setSaving(true);
        setMessage("");
        setError("");
        try {
            const updated = await changeBooking(`${customer.customerId}/regular-cleaning`, "PUT", {
                effectiveFrom: fields.get("effectiveFrom"),
                startsOn: fields.get("startsOn"),
                repeatEveryWeeks: Number(fields.get("repeatEveryWeeks")),
                durationMinutes: Number(fields.get("durationMinutes")),
                paused: fields.has("paused"),
            });
            onUpdate(customer.customerId, (current) => ({
                ...current,
                regularCleaning: updated.regularCleaning,
                regularCleaningPlans: updated.regularCleaningPlans,
            }));
            setMessage(`Regular cleaning change saved for ${effectiveFrom}.`);
        } catch (failure) {
            setError(failure.message);
        } finally {
            setSaving(false);
        }
    }

    return (
        <section className="border rounded p-3 mb-3" aria-labelledby="regular-booking-heading">
            <h3 className="h5" id="regular-booking-heading">Regular cleaning</h3>
            <form onSubmit={save}>
                <fieldset disabled={saving}>
                    <div className="row g-2">
                        <div className="col-sm-6">
                            <label htmlFor="regular-effective" className="form-label">Apply change from</label>
                            <input id="regular-effective" name="effectiveFrom" type="date" className="form-control"
                                min={today} value={effectiveFrom} required onChange={(event) => {
                                    const next = event.target.value;
                                    setEffectiveFrom(next);
                                    if (next && startsOn < next) setStartsOn(nextDateForPlan(regular, next));
                                }} />
                        </div>
                        <div className="col-sm-6">
                            <label htmlFor="regular-start" className="form-label">First visit under new schedule</label>
                            <input id="regular-start" name="startsOn" type="date" className="form-control"
                                min={effectiveFrom || today} value={startsOn}
                                onChange={(event) => setStartsOn(event.target.value)} required />
                        </div>
                        <div className="col-sm-6">
                            <label htmlFor="regular-interval" className="form-label">Repeat</label>
                            <select id="regular-interval" name="repeatEveryWeeks" className="form-select"
                                defaultValue={regular?.repeatEveryWeeks ?? 1}>
                                <option value="1">Every week</option>
                                <option value="2">Every 2 weeks</option>
                                <option value="4">Every 4 weeks</option>
                            </select>
                        </div>
                        <div className="col-sm-6">
                            <label htmlFor="regular-duration" className="form-label">Estimated minutes</label>
                            <input id="regular-duration" name="durationMinutes" type="number" className="form-control"
                                defaultValue={regular?.durationMinutes ?? 120} min="1" step="1" required />
                        </div>
                    </div>
                    <p className="form-text mb-0">Visits before the change date keep their original schedule.</p>
                    <div className="form-check my-3">
                        <input id="regular-paused" name="paused" type="checkbox" className="form-check-input"
                            defaultChecked={regular?.paused ?? false} />
                        <label className="form-check-label" htmlFor="regular-paused">Pause regular cleaning</label>
                    </div>
                    <button type="submit" className="btn btn-sm btn-dark">{saving ? "Saving…" : "Save regular cleaning"}</button>
                </fieldset>
            </form>
            {message && <p className="mt-2 mb-0" role="status">{message}</p>}
            {error && <p className="mt-2 mb-0 text-danger" role="alert">{error}</p>}
        </section>
    );
}

export function ExtraBookings({ customer, today, onUpdate, formatDate }) {
    const [editingId, setEditingId] = useState(null);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const visits = customer.extraVisits ?? [];
    const editing = visits.find(({ visitId }) => visitId === editingId);
    const basePath = `${customer.customerId}/extra-visits`;

    async function saveExtra(event) {
        event.preventDefault();
        const form = event.currentTarget;
        const fields = new FormData(form);
        setBusy(true);
        setMessage("");
        setError("");
        try {
            const saved = await changeBooking(editing ? `${basePath}/${editing.visitId}` : basePath, editing ? "PUT" : "POST", {
                visitDate: fields.get("visitDate"),
                durationMinutes: Number(fields.get("durationMinutes")),
            });
            onUpdate(customer.customerId, (current) => ({
                ...current,
                extraVisits: [...(current.extraVisits ?? []).filter(({ visitId }) => visitId !== saved.visitId), saved]
                    .sort((a, b) => a.visitDate.localeCompare(b.visitDate) || a.visitId - b.visitId),
            }));
            setMessage(editing ? "Extra visit updated." : "Extra visit booked.");
            setEditingId(null);
            form.reset();
        } catch (failure) {
            setError(failure.message);
        } finally {
            setBusy(false);
        }
    }

    async function cancelExtra(visit) {
        if (!window.confirm(`Cancel the extra visit on ${formatDate(visit.visitDate)}?`)) return;
        setBusy(true);
        setMessage("");
        setError("");
        try {
            await changeBooking(`${basePath}/${visit.visitId}`, "DELETE");
            onUpdate(customer.customerId, (current) => ({
                ...current,
                extraVisits: current.extraVisits.filter(({ visitId }) => visitId !== visit.visitId),
            }));
            if (editingId === visit.visitId) setEditingId(null);
            setMessage("Extra visit canceled.");
        } catch (failure) {
            setError(failure.message);
        } finally {
            setBusy(false);
        }
    }

    return (
        <section className="border rounded p-3" aria-labelledby="extra-bookings-heading">
            <h3 className="h5" id="extra-bookings-heading">Extra visits</h3>
            {visits.length === 0 ? (
                <p className="text-body-secondary">No extra visits booked.</p>
            ) : (
                <ul className="list-group list-group-flush mb-3">
                    {visits.map((visit) => (
                        <li key={visit.visitId} className="list-group-item px-0 d-flex flex-wrap justify-content-between align-items-center gap-2">
                            <span>{formatDate(visit.visitDate)} · {visit.durationMinutes} min</span>
                            {visit.visitDate >= today && <div className="d-flex gap-2">
                                <button type="button" className="btn btn-sm btn-outline-dark" disabled={busy}
                                    onClick={() => { setEditingId(visit.visitId); setError(""); setMessage(""); }}>Edit</button>
                                <button type="button" className="btn btn-sm btn-outline-danger" disabled={busy}
                                    onClick={() => cancelExtra(visit)}>Cancel visit</button>
                            </div>}
                        </li>
                    ))}
                </ul>
            )}
            <form key={editingId ?? "new"} onSubmit={saveExtra}>
                <fieldset disabled={busy}>
                    <legend className="h6">{editing ? "Edit extra visit" : "Book an extra visit"}</legend>
                    <div className="row g-2 mb-3">
                        <div className="col-sm-6">
                            <label htmlFor="extra-date" className="form-label">Visit date</label>
                            <input id="extra-date" name="visitDate" type="date" className="form-control"
                                min={today} defaultValue={editing?.visitDate ?? today} required />
                        </div>
                        <div className="col-sm-6">
                            <label htmlFor="extra-duration" className="form-label">Estimated minutes</label>
                            <input id="extra-duration" name="durationMinutes" type="number" className="form-control"
                                defaultValue={editing?.durationMinutes ?? 120} min="1" step="1" required />
                        </div>
                    </div>
                    <div className="d-flex gap-2">
                        <button type="submit" className="btn btn-sm btn-dark">
                            {busy ? "Saving…" : editing ? "Save changes" : "Book extra visit"}
                        </button>
                        {editing && <button type="button" className="btn btn-sm btn-outline-dark"
                            onClick={() => setEditingId(null)}>Stop editing</button>}
                    </div>
                </fieldset>
            </form>
            {message && <p className="mt-2 mb-0" role="status">{message}</p>}
            {error && <p className="mt-2 mb-0 text-danger" role="alert">{error}</p>}
        </section>
    );
}
