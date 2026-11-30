import { Navigate, Route, Routes } from "react-router-dom";
import DirectoryList from "./components/DirectoryList.jsx";
import Menubar from "./components/menubar/menubar.jsx";
import Appointments from "./pages/Appointments/Appointments.jsx";
import ScheduleCalendar from "./pages/Schedule/ScheduleCalendar.jsx";
import { schedulerTabs } from "./schedulerTabs.js";

const App = () => {
    return (
        <>
            <Menubar />
            <main className="container py-4">
                <Routes>
                    <Route path="/" element={<Navigate to="/dashboard" replace />} />
                    {schedulerTabs.map(({ path, title, description, directory }) => (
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
                                    {directory && <DirectoryList key={directory} directory={directory} />}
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
