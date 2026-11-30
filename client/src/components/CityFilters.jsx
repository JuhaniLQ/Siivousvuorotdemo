const cities = ["Vantaa", "Helsinki", "Espoo"];

function CityFilters({ selectedCities, onChange }) {
    return (
        <div className="d-flex flex-wrap gap-2 mb-3" role="group" aria-label="Filter by city">
            {cities.map((city) => {
                const key = city.toLocaleLowerCase();
                const selected = selectedCities.includes(key);
                return (
                    <button key={city} type="button" className={`btn btn-sm ${selected ? "btn-dark" : "btn-outline-dark"}`}
                        aria-pressed={selected}
                        onClick={() => onChange((current) => current.includes(key)
                            ? current.filter((value) => value !== key)
                            : [...current, key])}>
                        {city}
                    </button>
                );
            })}
        </div>
    );
}

export default CityFilters;
