import { dailyCustomerLimit, dailyMinutesLimit, formatMinutes, workloadByCleaner } from "./scheduleData.js";

function CleanerWorkload({ employees, date, visits, assignments, loadFailed }) {
    if (loadFailed) return <p className="text-danger" role="alert">Couldn’t load cleaners.</p>;
    if (employees === null) return <p role="status">Loading cleaners…</p>;
    if (employees.length === 0) return <p>No cleaners yet.</p>;

    const workloads = workloadByCleaner(visits, date, assignments);

    return (
        <div className="table-responsive">
            <table className="table align-middle" aria-labelledby="day-visits-heading">
                <thead>
                    <tr>
                        <th scope="col">Cleaner</th>
                        <th scope="col">Assigned time</th>
                        <th scope="col">Assigned customers</th>
                    </tr>
                </thead>
                <tbody>
                    {employees.map(({ employeeId, name }) => {
                        const { minutes, customers } = workloads.get(employeeId) ?? { minutes: 0, customers: 0 };
                        return (
                            <tr key={employeeId}>
                                <th scope="row"><span className="text-body-secondary me-2">#{employeeId}</span>{name}</th>
                                <td>{formatMinutes(minutes)} / {formatMinutes(dailyMinutesLimit)}</td>
                                <td>{customers} / {dailyCustomerLimit}</td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}

export default CleanerWorkload;
