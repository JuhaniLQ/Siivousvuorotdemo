import { useDirectoryRecords } from "../../api/useDirectoryRecords.js";
import CustomerList from "../../components/CustomerList.jsx";

function CustomersPage() {
    const { records, setRecords, failed } = useDirectoryRecords("customers");
    const { records: employeeRecords, failed: employeeLoadFailed } = useDirectoryRecords("employees");
    const employees = employeeRecords?.filter(({ unavailable }) => !unavailable) ?? null;

    if (failed) {
        return <p className="mt-3 text-danger" role="alert">Couldn’t load customers. Check that the backend is running.</p>;
    }
    if (records === null) {
        return <p className="mt-3 text-body-secondary" role="status">Loading customers…</p>;
    }
    if (records.length === 0) {
        return <p className="mt-3 text-body-secondary">No customers yet.</p>;
    }

    function updateCustomer(updated) {
        setRecords((current) => current.map((customer) =>
            customer.customerId === updated.customerId ? updated : customer));
    }

    return <CustomerList customers={records} employees={employees} employeeLoadFailed={employeeLoadFailed}
        onCustomerUpdated={updateCustomer} />;
}

export default CustomersPage;
