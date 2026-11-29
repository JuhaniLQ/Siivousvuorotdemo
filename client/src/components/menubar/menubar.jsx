import './Menubar.css'
import {assets} from "../../assets/assets.js";
import { Link, NavLink } from 'react-router-dom'
import { schedulerTabs } from '../../schedulerTabs.js'


const Menubar = () => {
    return (
        <nav className="navbar navbar-expand-lg navbar-dark bg-dark px-2" aria-label="Scheduler">
            <Link className="navbar-brand" to="/dashboard" aria-label="Dashboard">
                <img src={assets.logo} alt="Logo" height="40"/>
            </Link>
            <button className="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#navbarNav"
                    aria-controls="navbarNav" aria-expanded="false" aria-label="Toggle navigation">
                <span className="navbar-toggler-icon"></span>
            </button>
            <div className="collapse navbar-collapse p-2" id="navbarNav">
                <ul className="navbar-nav me-auto mb-2 mb-lg-0">
                    {schedulerTabs.map(({ path, title }) => (
                        <li className="nav-item" key={path}>
                            <NavLink className="nav-link" to={path} end>{title}</NavLink>
                        </li>
                    ))}
                </ul>
            </div>
        </nav>
    )
}

export default Menubar
