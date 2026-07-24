const API_KEY = "YOUR_OPENWEATHER_API_KEY";
const BASE_URL = "https://api.openweathermap.org/data/2.5/weather";
const DEFAULT_CITY = "London";

const state = {
  units: localStorage.getItem("weatheros-units") || "metric",
  theme: localStorage.getItem("weatheros-theme") || "dark",
  favorites: JSON.parse(localStorage.getItem("weatheros-favorites") || "[]"),
  recent: JSON.parse(localStorage.getItem("weatheros-recent") || "[]"),
  currentCity: "",
  currentWeather: null,
};

const elements = {
  searchPanel: document.getElementById("searchPanel"),
  searchForm: document.getElementById("searchForm"),
  cityInput: document.getElementById("cityInput"),
  searchButton: document.getElementById("searchButton"),
  statusCard: document.getElementById("statusCard"),
  weatherPanel: document.getElementById("weatherPanel"),
  cityName: document.getElementById("cityName"),
  dateTime: document.getElementById("dateTime"),
  weatherDescription: document.getElementById("weatherDescription"),
  temperature: document.getElementById("temperature"),
  feelsLike: document.getElementById("feelsLike"),
  weatherIcon: document.getElementById("weatherIcon"),
  countryBadge: document.getElementById("countryBadge"),
  humidityBadge: document.getElementById("humidityBadge"),
  humidity: document.getElementById("humidity"),
  windSpeed: document.getElementById("windSpeed"),
  pressure: document.getElementById("pressure"),
  visibility: document.getElementById("visibility"),
  favoriteButton: document.getElementById("favoriteButton"),
  recentCities: document.getElementById("recentCities"),
  favoriteCities: document.getElementById("favoriteCities"),
  clearRecentButton: document.getElementById("clearRecentButton"),
  themeToggle: document.getElementById("themeToggle"),
  locationButton: document.getElementById("locationButton"),
  unitToggle: document.getElementById("unitToggle"),
  particleLayer: document.getElementById("particleLayer"),
};

function init() {
  applyTheme(state.theme);
  updateUnitButton();
  attachEvents();
  renderChips();
  loadWeather(DEFAULT_CITY);
}

function attachEvents() {
  elements.searchForm.addEventListener("submit", handleSearch);
  elements.favoriteButton.addEventListener("click", toggleFavorite);
  elements.clearRecentButton.addEventListener("click", clearRecentCities);
  elements.themeToggle.addEventListener("click", toggleTheme);
  elements.locationButton.addEventListener("click", useCurrentLocation);
  elements.unitToggle.addEventListener("click", toggleUnits);

  elements.weatherPanel.addEventListener("pointermove", handleTilt);
  elements.weatherPanel.addEventListener("pointerleave", resetTilt);
}

function handleSearch(event) {
  event.preventDefault();
  const city = elements.cityInput.value.trim();

  if (!city) {
    showStatusCard(
      "empty",
      "Empty input",
      "Type a city name to see live weather.",
    );
    return;
  }

  loadWeather(city);
}

async function loadWeather(city) {
  setLoading(true);
  hideStatusCard();

  if (!navigator.onLine) {
    setLoading(false);
    showStatusCard(
      "offline",
      "Internet disconnected",
      "Reconnect and try again.",
    );
    return;
  }

  if (API_KEY === "YOUR_OPENWEATHER_API_KEY") {
    setLoading(false);
    showStatusCard(
      "api",
      "API key required",
      "Replace the placeholder key in script.js with your OpenWeatherMap API key to fetch live weather.",
    );
    return;
  }

  try {
    const url = buildUrl(city);
    const response = await fetch(url);

    if (!response.ok) {
      if (response.status === 404) {
        throw new Error("city-not-found");
      }
      throw new Error("api-error");
    }

    const data = await response.json();
    updateWeather(data);
    pushRecentCity(data.name);
    renderChips();
    state.currentCity = data.name;
  } catch (error) {
    if (error.message === "city-not-found") {
      showStatusCard(
        "city",
        "City not found",
        "Try a nearby city or check for spelling mistakes.",
      );
    } else if (!navigator.onLine) {
      showStatusCard(
        "offline",
        "Internet disconnected",
        "Reconnect and try again.",
      );
    } else {
      showStatusCard(
        "api",
        "API error",
        "The forecast service is unavailable right now.",
      );
    }
  } finally {
    setLoading(false);
  }
}

function buildUrl(city) {
  const url = new URL(BASE_URL);
  url.searchParams.set("q", city);
  url.searchParams.set("appid", API_KEY);
  url.searchParams.set(
    "units",
    state.units === "metric" ? "metric" : "imperial",
  );
  return url.toString();
}

function updateWeather(data) {
  const weather = data.weather[0];
  const temperatureUnit = state.units === "metric" ? "°C" : "°F";
  const speedUnit = state.units === "metric" ? "km/h" : "mph";
  const visibilityValue = data.visibility
    ? (data.visibility / 1000).toFixed(1)
    : "--";

  elements.cityName.textContent = `${data.name}, ${data.sys.country}`;
  elements.dateTime.textContent = new Date(data.dt * 1000).toLocaleString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  elements.weatherDescription.textContent = weather.description;
  elements.temperature.innerHTML = `${Math.round(data.main.temp)}<span>${temperatureUnit}</span>`;
  elements.feelsLike.textContent = `${Math.round(data.main.feels_like)}${temperatureUnit}`;
  elements.weatherIcon.src = `https://openweathermap.org/img/wn/${weather.icon}@4x.png`;
  elements.weatherIcon.alt = weather.description;
  elements.countryBadge.textContent = data.sys.country;
  elements.humidityBadge.textContent = `Humidity ${data.main.humidity}%`;
  elements.humidity.textContent = `${data.main.humidity}%`;
  elements.windSpeed.textContent = `${Math.round(data.wind.speed * (state.units === "metric" ? 3.6 : 2.237))} ${speedUnit}`;
  elements.pressure.textContent = `${data.main.pressure} hPa`;
  elements.visibility.textContent = `${visibilityValue} km`;
  elements.favoriteButton.textContent = state.favorites.includes(data.name)
    ? "★"
    : "☆";
  elements.favoriteButton.setAttribute(
    "aria-pressed",
    state.favorites.includes(data.name),
  );

  state.currentWeather = data;
  setWeatherTheme(weather.main);
  elements.cityInput.value = "";
}

function setWeatherTheme(mainCondition) {
  const normalized = mainCondition.toLowerCase();
  document.body.classList.remove(
    "weather-clear",
    "weather-clouds",
    "weather-rain",
    "weather-snow",
    "weather-thunderstorm",
    "weather-drizzle",
  );

  if (normalized.includes("rain") || normalized.includes("drizzle")) {
    document.body.classList.add("weather-rain");
    createEffectParticles("rain");
  } else if (normalized.includes("snow")) {
    document.body.classList.add("weather-snow");
    createEffectParticles("snow");
  } else if (normalized.includes("thunder")) {
    document.body.classList.add("weather-thunderstorm");
    createEffectParticles("thunder");
  } else if (normalized.includes("cloud")) {
    document.body.classList.add("weather-clouds");
    createEffectParticles("cloud");
  } else {
    document.body.classList.add("weather-clear");
    createEffectParticles("clear");
  }
}

function createEffectParticles(type) {
  elements.particleLayer.innerHTML = "";

  if (type === "rain") {
    for (let index = 0; index < 40; index += 1) {
      const drop = document.createElement("div");
      drop.className = "rain-drop";
      drop.style.setProperty("--x", `${Math.random() * 100}%`);
      drop.style.setProperty("--duration", `${0.7 + Math.random() * 0.6}s`);
      drop.style.setProperty("--delay", `${Math.random() * 0.6}s`);
      elements.particleLayer.appendChild(drop);
    }
  } else if (type === "snow") {
    for (let index = 0; index < 40; index += 1) {
      const flake = document.createElement("div");
      flake.className = "snow-flake";
      flake.style.setProperty("--x", `${Math.random() * 100}%`);
      flake.style.setProperty("--duration", `${4 + Math.random() * 3}s`);
      flake.style.setProperty("--delay", `${Math.random() * 1.5}s`);
      elements.particleLayer.appendChild(flake);
    }
  } else if (type === "thunder") {
    const bolt = document.createElement("div");
    bolt.className = "lightning";
    elements.particleLayer.appendChild(bolt);
  }
}

function pushRecentCity(cityName) {
  const cleanedName = cityName.trim();
  state.recent = [
    cleanedName,
    ...state.recent.filter((item) => item !== cleanedName),
  ].slice(0, 6);
  localStorage.setItem("weatheros-recent", JSON.stringify(state.recent));
}

function clearRecentCities() {
  state.recent = [];
  localStorage.setItem("weatheros-recent", JSON.stringify(state.recent));
  renderChips();
}

function toggleFavorite() {
  if (!state.currentWeather) {
    return;
  }

  const cityName = state.currentWeather.name;
  if (state.favorites.includes(cityName)) {
    state.favorites = state.favorites.filter((item) => item !== cityName);
  } else {
    state.favorites = [
      cityName,
      ...state.favorites.filter((item) => item !== cityName),
    ];
  }

  localStorage.setItem("weatheros-favorites", JSON.stringify(state.favorites));
  renderChips();
  elements.favoriteButton.textContent = state.favorites.includes(cityName)
    ? "★"
    : "☆";
  elements.favoriteButton.setAttribute(
    "aria-pressed",
    state.favorites.includes(cityName),
  );
}

function renderChips() {
  elements.recentCities.innerHTML = "";
  elements.favoriteCities.innerHTML = "";

  if (state.recent.length) {
    state.recent.forEach((city) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = city;
      button.addEventListener("click", () => loadWeather(city));
      elements.recentCities.appendChild(button);
    });
  } else {
    elements.recentCities.innerHTML =
      '<span class="badge">No recent searches yet</span>';
  }

  if (state.favorites.length) {
    state.favorites.forEach((city) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = city;
      button.addEventListener("click", () => loadWeather(city));
      elements.favoriteCities.appendChild(button);
    });
  } else {
    elements.favoriteCities.innerHTML =
      '<span class="badge">Tap the star to save favorites</span>';
  }
}

function toggleTheme() {
  state.theme = state.theme === "dark" ? "light" : "dark";
  applyTheme(state.theme);
  localStorage.setItem("weatheros-theme", state.theme);
}

function applyTheme(theme) {
  document.body.classList.toggle("theme-light", theme === "light");
  elements.themeToggle.textContent = theme === "dark" ? "🌙" : "☀️";
}

function toggleUnits() {
  state.units = state.units === "metric" ? "imperial" : "metric";
  updateUnitButton();
  localStorage.setItem("weatheros-units", state.units);
  if (state.currentWeather) {
    updateWeather(state.currentWeather);
  }
}

function updateUnitButton() {
  elements.unitToggle.textContent = state.units === "metric" ? "°C" : "°F";
}

async function useCurrentLocation() {
  if (!navigator.geolocation) {
    showStatusCard(
      "api",
      "Location unavailable",
      "Geolocation is not supported on this device.",
    );
    return;
  }

  setLoading(true);
  try {
    const position = await new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject);
    });

    const { latitude, longitude } = position.coords;
    const url = `${BASE_URL}?lat=${latitude}&lon=${longitude}&appid=${API_KEY}&units=${state.units === "metric" ? "metric" : "imperial"}`;
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error("api-error");
    }

    const data = await response.json();
    updateWeather(data);
    pushRecentCity(data.name);
    renderChips();
  } catch (error) {
    showStatusCard(
      "api",
      "Location unavailable",
      "We could not resolve your location.",
    );
  } finally {
    setLoading(false);
  }
}

function setLoading(isLoading) {
  elements.searchPanel.classList.toggle("loading", isLoading);
  elements.searchButton.disabled = isLoading;
}

function showStatusCard(type, title, message) {
  const icons = {
    empty: "◌",
    city: "⌂",
    offline: "⚠",
    api: "✦",
  };

  elements.statusCard.innerHTML = `
    <div style="display:flex; align-items:center; gap:10px;">
      <span style="font-size:1.25rem;">${icons[type] || "✦"}</span>
      <div>
        <strong>${title}</strong>
        <div style="color: var(--muted); margin-top:4px;">${message}</div>
      </div>
    </div>
  `;
  elements.statusCard.classList.remove("hidden");
}

function hideStatusCard() {
  elements.statusCard.classList.add("hidden");
  elements.statusCard.innerHTML = "";
}

function handleTilt(event) {
  const rect = elements.weatherPanel.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  const rotateY = (x / rect.width - 0.5) * 12;
  const rotateX = (0.5 - y / rect.height) * 10;
  elements.weatherPanel.style.transform = `perspective(1400px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(-6px)`;
}

function resetTilt() {
  elements.weatherPanel.style.transform = "";
}

init();
