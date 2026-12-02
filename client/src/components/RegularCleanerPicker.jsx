import { useEffect, useState } from "react";
import CleanerSelectionForm from "./CleanerSelectionForm.jsx";

function RegularCleanerPicker({ customer, onCustomerUpdated, scrollTarget }) {
    const [employees, setEmployees] = useState(null);
    const [loadFailed, setLoadFailed] = useState(false);
    const [editing, setEditing] = useState(false);

    useEffect(() => {
        const controller = new AbortController();
        fetch("/api/v1.0/employees", { signal: controller.signal })
            .then((response) => {
                if (!response.ok) throw new Error("Could not load employees");
                return response.json();
            })
            .then((data) => {
                if (!Array.isArray(data)) throw new Error("Expected an employee list");
                if (!controller.signal.aborted) setEmployees(data);
            })
            .catch(() => {
                if (!controller.signal.aborted) setLoadFailed(true);
            });
        return () => controller.abort();
    }, []);

    const assignedId = customer.regularEmployeeId ?? null;
    const assigned = employees?.find((employee) => employee.employeeId === assignedId);
    const assignedLabel = assigned?.name ?? (assignedId == null ? "No regular cleaner" : "#" + assignedId);

    async function saveCleaner(employeeId) {
        const response = await fetch("/api/v1.0/customers/" + customer.customerId + "/regular-cleaner", {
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
