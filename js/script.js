// Services will be loaded from the backend
let services = [];

const servicesBox = document.getElementById("services");
const searchBox = document.getElementById("searchBox");

// Create service cards from the list and show them on the page
function showServices(list) {
  if (list.length === 0) {
    servicesBox.innerHTML = "<p>No services found.</p>";
    return;
  }

  servicesBox.innerHTML = list.map(service => {
    const ratingText = service.review_count > 0
      ? `★ ${Number(service.average_rating).toFixed(1)} (${service.review_count} reviews)`
      : "New on FixKaro";

    return `
    <div class="card">
      <div class="card-icon">${service.icon}</div>
      <h3>${service.name}</h3>
      <p>${service.description}</p>
      <p>${ratingText}</p>
      <a href="html/providers.html?service=${encodeURIComponent(service.name)}">
        <button class="book-btn">View Providers</button>
      </a>
    </div>`;
  }).join("");
}

// Load the services from the backend and database
async function loadServices() {
  servicesBox.innerHTML = "<p>Loading services...</p>";

  try {
    const response = await fetch("https://fixkaro-backend.onrender.com/api/services");
    services = await response.json();
    showServices(services);
  } catch (error) {
    servicesBox.innerHTML = "<p>Could not load services. Please try again later.</p>";
  }
}

loadServices();

// Show only matching cards while searching
searchBox.addEventListener("input", () => {
  const word = searchBox.value.toLowerCase();
  const filtered = services.filter(s => s.name.toLowerCase().includes(word));
  showServices(filtered);
});