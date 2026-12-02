import { Navigate, Route, Routes } from "react-router-dom";
import Menubar from "./components/Menubar.jsx";
import Appointments from "./pages/Appointments/Appointments.jsx";
import CustomersPage from "./pages/Customers/CustomersPage.jsx";
import EmployeesPage from "./pages/Employees/EmployeesPage.jsx";
import ScheduleCalendar from "./pages/Schedule/ScheduleCalendar.jsx";
import { schedulerTabs } from "./schedulerTabs.js";

const App = () => {
    return (
        <>
            <Menubar />
            <main className="container py-4">
                <Routes>
                    <Route path="/" element={<Navigate to="/schedule" replace />} />
                    <Route path="/dashboard" element={<Navigate to="/schedule" replace />} />
                    {schedulerTabs.map(({ path, title, description }) => (
                        <Route
                            key={path}
                            path={path}
                            element={
                                <>
                                    <header className="border-bottom pb-3">
                                        <h1>{title}</h1>
                                        <p className="text-body-secondary mb-0">{description}</p>
                                    </header>
                                    {path === "/schedule" && <ScheduleCalendar />}
                                    {path === "/appointments" && <Appointments />}
                                    {path === "/customers" && <CustomersPage />}
                                    {path === "/employees" && <EmployeesPage />}
                                </>
                            }
                        />
                    ))}
                </Routes>
            </main>
        </>
    );
};

export default App;
