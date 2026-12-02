import { useState } from "react";
import { apiUrl } from "../api/apiUrl.js";
import CleanerSelectionForm from "./CleanerSelectionForm.jsx";

function RegularCleanerPicker({ customer, employees, loadFailed, onCustomerUpdated, scrollTarget }) {
    const [editing, setEditing] = useState(false);

    const assignedId = customer.regularEmployeeId ?? null;
    const assigned = employees?.find((employee) => employee.employeeId === assignedId);
    const assignedLabel = assigned?.name ?? (assignedId == null ? "No regular cleaner" : "#" + assignedId);

    async function saveCleaner(employeeId) {
        const response = await fetch(apiUrl(`customers/${customer.customerId}/regular-cleaner`), {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ regularEmployeeId: employeeId }),
        });
        if (!response.ok) throw new Error("Could not update the regular cleaner. Try again.");
        onCustomerUpdated(await response.json());
        setEditing(false);
    }

    return (
        <section className="mt-3" aria-label="Regular cleaner">
            <div className="d-flex flex-wrap align-items-center gap-2">
                <strong>Regular cleaner</strong>
                <span>{assignedLabel}</span>
                {!editing && (
                    <button type="button" className="btn btn-sm btn-outline-dark"
                        onClick={() => setEditing(true)}>Change</button>
                )}
            </div>
            {editing && <CleanerSelectionForm customer={customer} employees={employees} loadFailed={loadFailed}
                assignedId={assignedId} emptyLabel="No regular cleaner" onSave={saveCleaner} scrollTarget={scrollTarget}
                onCancel={() => setEditing(false)} />}
        </section>
    );
}

export default RegularCleanerPicker;
