import './Menubar.css'
import { NavLink } from 'react-router-dom'
import { schedulerTabs } from '../../schedulerTabs.js'


const Menubar = () => {
    return (
        <nav className="navbar navbar-expand-lg navbar-dark bg-dark justify-content-start" aria-label="Scheduler">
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
            <div className="collapse navbar-collapse" id="navbarNav">
                <ul className="navbar-nav">
                    {schedulerTabs.map(({ path, title }) => (
                        <li className="nav-item" key={path}>
                            <NavLink className="nav-link px-2" to={path} end>{title}</NavLink>
                        </li>
                    ))}
                </ul>
            </div>
        </nav>
    )
}

export default Menubar
