// Providers page: choose a provider by price, rating and available time
const params = new URLSearchParams(window.location.search);
const service = params.get("service") || "Service";

document.getElementById("providersTitle").textContent = service + " providers";

const providersBox = document.getElementById("providersList");
const sortSelect = document.getElementById("sortSelect");
let providers = [];

// Show the available time in a friendly format
function availableText(time) {
  if (!time) {
    return "Available time not set";
  }

  const now = new Date();
  const current = now.toTimeString().slice(0, 8);
  const shown = time.slice(0, 5);

  return current >= time
    ? `Available now (from ${shown})`
    : `Available from ${shown}`;
}

// Minutes from now until the provider is available
function waitMinutes(time) {
  if (!time) {
    return 9999;
  }

  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const parts = time.split(":");
  const availableMinutes = Number(parts[0]) * 60 + Number(parts[1]);

  return availableMinutes <= currentMinutes
    ? 0
    : availableMinutes - currentMinutes;
}

// Sort the providers in the chosen order and show them
function showProviders() {
  const sorted = [...providers];
  const sortBy = sortSelect.value;

  if (sortBy === "priceLow") {
    sorted.sort((a, b) => a.price - b.price);
  } else if (sortBy === "priceHigh") {
    sorted.sort((a, b) => b.price - a.price);
  } else if (sortBy === "rating") {
    sorted.sort((a, b) => Number(b.average_rating) - Number(a.average_rating));
  } else if (sortBy === "soonest") {
    sorted.sort((a, b) => waitMinutes(a.available_from) - waitMinutes(b.available_from));
  }

  providersBox.innerHTML = sorted.map(provider => {
    const ratingText = provider.review_count > 0
      ? `★ ${Number(provider.average_rating).toFixed(1)} (${provider.review_count} reviews)`
      : "New on FixKaro";

    return `
      <div class="booking-card">
        <h3>${provider.name}</h3>
        <p>${ratingText}</p>
        <p><strong>${availableText(provider.available_from)}</strong></p>
        <p class="price">Starting at ₹${provider.price}</p>
        <a href="booking.html?service=${encodeURIComponent(service)}&providerId=${provider.id}&providerName=${encodeURIComponent(provider.name)}&price=${provider.price}">
          <button class="accept-btn">Book ${provider.name}</button>
        </a>
      </div>`;
  }).join("");
}

// Load the providers from the backend
async function loadProviders() {
  providersBox.innerHTML = "<p>Loading providers...</p>";

  try {
    const response = await fetch(
      "https://fixkaro-backend.onrender.com/api/providers?service=" + encodeURIComponent(service)
    );
    const data = await response.json();
    providers = data.providers || [];

    if (providers.length === 0) {
      providersBox.innerHTML = "<p>No providers available for this service yet. Please check again later.</p>";
      return;
    }

    showProviders();
  } catch (error) {
    providersBox.innerHTML = "<p>Could not load providers. Please try again later.</p>";
  }
}

// Re-sort when the customer changes the sort option
sortSelect.addEventListener("change", showProviders);

loadProviders();