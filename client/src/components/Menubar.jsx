import './Menubar.css'
import { useState } from 'react'
import { demoMode, resetDemo } from '../api/apiUrl.js'
import { NavLink } from 'react-router-dom'
import { schedulerTabs } from '../schedulerTabs.js'


const Menubar = () => {
    const [resetFailed, setResetFailed] = useState(false)

    async function reset() {
        if (!window.confirm("Restore the sample data and clear your demo edits?")) return
        setResetFailed(false)
        try {
            await resetDemo()
            window.location.reload()
        } catch {
            setResetFailed(true)
        }
    }

    return (
        <nav className={`navbar navbar-expand-lg navbar-dark bg-dark justify-content-start${demoMode ? " sticky-top" : ""}`} aria-label="Scheduler">
            <button
                className="navbar-toggler ms-2"
                type="button"
                data-bs-toggle="collapse"
                data-bs-target="#navbarNav"
                aria-controls="navbarNav"
                aria-expanded="false"
                aria-label="Toggle navigation"
            >
                <span className="navbar-toggler-icon"></span>
            </button>
            <div className="collapse navbar-collapse order-3 order-lg-1" id="navbarNav">
                <ul className="navbar-nav">
                    {schedulerTabs.map(({ path, title }) => (
                        <li className="nav-item" key={path}>
                            <NavLink className="nav-link px-2" to={path} end>{title}</NavLink>
                        </li>
                    ))}
                </ul>
            </div>
            {demoMode && (
                <div className="ms-auto me-2 order-2 d-flex align-items-center gap-2">
                    {resetFailed && <span className="small text-white" role="alert">Could not reset the demo.</span>}
                    <button className="btn btn-sm btn-outline-warning" type="button" onClick={reset}>Reset demo</button>
                </div>
            )}
        </nav>
    )
}

export default Menubar
