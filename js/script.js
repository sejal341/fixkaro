// Header: show Login when logged out, name and Logout when logged in
const nav = document.querySelector("header nav");

function updateHeader() {
  if (!nav) return;

  nav.style.display = "flex";
  nav.style.gap = "10px";
  nav.style.alignItems = "center";
  nav.style.flexWrap = "wrap";
  nav.style.justifyContent = "flex-end";

  const token = localStorage.getItem("fixkaroToken");
  let user = null;

  try {
    user = JSON.parse(localStorage.getItem("fixkaroUser"));
  } catch (error) {
    user = null;
  }

  if (!token || !user) {
    nav.innerHTML = `
      <a href="html/my-bookings.html"><button class="book-btn">My Bookings</button></a>
      <a href="html/login.html"><button class="login-btn">Login</button></a>`;
    return;
  }

  const firstName = String(user.name || "User").split(" ")[0].replace(/[<>&"']/g, "");
  let mainLink = "html/my-bookings.html";
  let mainLabel = "My Bookings";

  if (user.role === "provider") {
    mainLink = "html/provider.html";
    mainLabel = "Dashboard";
  } else if (user.role === "admin") {
    mainLink = "html/admin.html";
    mainLabel = "Admin Panel";
  }

  nav.innerHTML = `
    <span>Hi, ${firstName}</span>
    <a href="${mainLink}"><button class="book-btn">${mainLabel}</button></a>
    <button id="logoutBtn" class="login-btn">Logout</button>`;

  document.getElementById("logoutBtn").addEventListener("click", () => {
    localStorage.removeItem("fixkaroToken");
    localStorage.removeItem("fixkaroUser");
    window.location.reload();
  });
}

updateHeader();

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

// Show the last loaded services instantly while fresh data is loading
try {
  const cachedServices = JSON.parse(localStorage.getItem("fixkaroServicesCache"));
  if (Array.isArray(cachedServices) && cachedServices.length > 0) {
    services = cachedServices;
    showServices(services);
  }
} catch (error) {
  services = [];
}

// Load the services from the backend and database
async function loadServices() {
  if (services.length === 0) {
    servicesBox.innerHTML = "<p>Loading services... The first load may take up to a minute.</p>";
  }

  try {
    const response = await fetch("https://fixkaro-backend.onrender.com/api/services");
    if (!response.ok) throw new Error("Could not load services");

    services = await response.json();
    localStorage.setItem("fixkaroServicesCache", JSON.stringify(services));

    const word = searchBox.value.toLowerCase();
    const filtered = services.filter(s => s.name.toLowerCase().includes(word));
    showServices(filtered);
  } catch (error) {
    if (services.length === 0) {
      servicesBox.innerHTML = "<p>Could not load services. Please try again later.</p>";
    }
  }
}

loadServices();

// Show only matching cards while searching
searchBox.addEventListener("input", () => {
  const word = searchBox.value.toLowerCase();
  const filtered = services.filter(s => s.name.toLowerCase().includes(word));
  showServices(filtered);
});