import './ManageCleaningTypes.css'
import CleaningTypeForm from "../../components/CleaningTypeForm/CleaningTypeForm.jsx";
import CleaningTypeList from "../../components/CleaningTypeList/CleaningTypeList.jsx";

const ManageCleaningTypes = () => {
    return (
        <div className="cleaning-types-container text-light">
            <div className="left-column">
                <CleaningTypeForm/>
            </div>
            <div className="right-column">
                <CleaningTypeList/>
            </div>
        </div>
    )
}
export default ManageCleaningTypes