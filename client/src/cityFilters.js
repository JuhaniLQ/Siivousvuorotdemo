export function matchesCityFilter(city, selectedCities) {
    return selectedCities.length === 0 || selectedCities.includes(city?.trim().toLocaleLowerCase());
}
