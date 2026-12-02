import { useEffect, useRef, useState } from "react";
import { apiUrl } from "../../api/apiUrl.js";
import { scrollIntoViewIfNeeded } from "../../components/scrollIntoViewIfNeeded.js";

function EmployeeAbsenceForm({ id, employeeId, today, onAdded, onCancel }) {
    const [startDate, setStartDate] = useState(today);
    const [endDate, setEndDate] = useState(today);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const formRef = useRef(null);

    useEffect(() => {
        scrollIntoViewIfNeeded(formRef.current);
    }, []);

    async function addAbsence(event) {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        setSaving(true);
        setError("");
        try {
            const response = await fetch(apiUrl(`employees/${employeeId}/absences`), {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ startDate, endDate, reason: fields.get("reason").trim() || null }),
            });
            if (!response.ok) {
                const problem = await response.json().catch(() => null);
                throw new Error(problem?.detail ?? problem?.message ?? "Couldn’t add the absence. Try again.");
            }
            onAdded(await response.json());
        } catch (failure) {
            setError(failure.message);
        } finally {
            setSaving(false);
        }
    }

    return (
        <form ref={formRef} id={id} className="border rounded p-3 mt-2" onSubmit={addAbsence}>
            <fieldset disabled={saving}>
                <legend className="h6">Add absence</legend>
                <div className="row g-2">
                    <div className="col-sm-6">
                        <label htmlFor={`${id}-start`} className="form-label">Start date</label>
                        <input id={`${id}-start`} type="date" className="form-control" value={startDate} required
                            onChange={(event) => {
                                const next = event.target.value;
                                setStartDate(next);
                                if (next && endDate < next) setEndDate(next);
                            }} />
                    </div>
                    <div className="col-sm-6">
                        <label htmlFor={`${id}-end`} className="form-label">End date</label>
                        <input id={`${id}-end`} type="date" className="form-control" value={endDate}
                            min={startDate} required onChange={(event) => setEndDate(event.target.value)} />
                    </div>
                    <div className="col-12">
                        <label htmlFor={`${id}-reason`} className="form-label">Reason (optional)</label>
                        <input id={`${id}-reason`} name="reason" type="text" className="form-control" maxLength={255} />
                    </div>
                </div>
                <div className="d-flex gap-2 mt-3">
                    <button type="submit" className="btn btn-sm btn-dark">{saving ? "Saving…" : "Save absence"}</button>
                    <button type="button" className="btn btn-sm btn-outline-dark" onClick={onCancel}>Cancel</button>
                </div>
            </fieldset>
            {error && <p className="mt-2 mb-0 text-danger" role="alert">{error}</p>}
        </form>
    );
}

export default EmployeeAbsenceForm;
