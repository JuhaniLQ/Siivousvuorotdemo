import axios from "axios";

export const createCleaningType = async (formData) => {
    return await axios.post('http://localhost:8080/api/v1.0/categories', formData)
}

export const deleteCleaningType = async (categoryId) => {
    return await axios.delete(`http://localhost:8080/api/v1.0/categories/${categoryId}`)
}

export const listCleaningTypes = async () => {
    return await axios.get('http://localhost:8080/api/v1.0/categories')
}