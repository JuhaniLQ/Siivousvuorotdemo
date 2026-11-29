import {assets} from "../../assets/assets.js";

const CleaningTypeForm = () => {
    return (
        <div className="mx-2 mt-2">
            <div className="row">
                <div className="card col-md-8 form-container">
                    <div className="card-body">
                        <form>
                            <div className="mb-3">
                                <label htmlFor="image" className="form-label">
                                    <img src={assets.logo} alt="" width={48}/>
                                </label>
                                <input type="file" name="image" id="image" className="form-control" hidden/>
                            </div>
                            <div className="mb-3">
                                <label htmlFor="name" className="form-label">Name</label>
                                <input type="text"
                                       name="name"
                                       className="form-control"
                                       id="name"
                                       placeholder="Cleaning type name"/>
                            </div>
                            <div className="mb-3">
                                <label htmlFor="name" className="form-label">Description</label>
                                <textarea
                                       rows="5"
                                       name="description"
                                       className="form-control"
                                       id="description"
                                       placeholder="Write content here..">

                                </textarea>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    )
}

export default CleaningTypeForm