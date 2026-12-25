// Admin dashboard: customers, providers, pending requests and bookings
const token = localStorage.getItem("fixkaroToken");
const user = JSON.parse(localStorage.getItem("fixkaroUser") || "null");
const message = document.getElementById("adminMessage");
const usersBox = document.getElementById("usersList");
const bookingsBox = document.getElementById("adminBookingsList");

let allUsers = [];
let currentTab = "customers";

// Only the logged-in admin can open this page
if (!token || !user || user.role !== "admin") {
  window.location.href = "login.html";
}

// Logout button
document.getElementById("logoutBtn").addEventListener("click", () => {
  localStorage.removeItem("fixkaroToken");
  localStorage.removeItem("fixkaroUser");
  window.location.href = "login.html";
});
// Show the time with AM or PM, for example 8:00 PM
function friendlyTime(time) {
  if (!time) return "";
  const parts = time.slice(0, 5).split(":");
  let hour = Number(parts[0]);
  const period = hour >= 12 ? "PM" : "AM";
  hour = hour % 12 || 12;
  return hour + ":" + parts[1] + " " + period;
}
// Show one tab at a time
function showTab(tab) {
  currentTab = tab;

  const bookingsSection = document.getElementById("bookingsSection");
  const usersTitle = document.getElementById("usersTitle");

  // Bookings tab shows bookings, the other tabs show people
  if (tab === "bookings") {
    bookingsSection.style.display = "block";
    usersTitle.style.display = "none";
    usersBox.style.display = "none";
    return;
  }

  bookingsSection.style.display = "none";
  usersTitle.style.display = "block";
  usersBox.style.display = "block";

  let list = [];
  let title = "";

  if (tab === "customers") {
    list = allUsers.filter(account => account.role === "customer");
    title = "Customers";
  } else if (tab === "providers") {
    list = allUsers.filter(account => account.role === "provider" && account.is_approved);
    title = "Providers";
  } else {
    list = allUsers.filter(account => account.role === "provider" && !account.is_approved);
    title = "Pending Requests";
  }

  usersTitle.textContent = title;

  if (list.length === 0) {
    usersBox.innerHTML = "<p>Nothing to show here.</p>";
    return;
  }

  usersBox.innerHTML = list.map(account => {
    const pending = account.role === "provider" && !account.is_approved;

    return `
    <div class="booking-card">
      <h3>${account.name} (${account.role})${account.is_blocked ? " — Blocked" : ""}${pending ? " — Pending approval" : ""}</h3>
      <p><strong>Email:</strong> ${account.email}</p>
      <p><strong>Mobile:</strong> ${account.mobile}</p>
      ${account.role === "provider" ? `<p><strong>Service:</strong> ${account.service || "Not set"} ${account.price ? "— ₹" + account.price : ""}</p>` : ""}
      ${pending ? `<button class="accept-btn" onclick="approveProvider(${account.id})">Approve Provider</button>` : ""}
      <button class="${account.is_blocked ? "accept-btn" : "reject-btn"}" onclick="toggleBlock(${account.id}, ${!account.is_blocked})">${account.is_blocked ? "Unblock" : "Block"}</button>
    </div>`;
  }).join("");
}

// Load all users and bookings
async function loadAdmin() {
  usersBox.innerHTML = "<p>Loading...</p>";
  bookingsBox.innerHTML = "<p>Loading bookings...</p>";

  try {
    const response = await fetch("https://fixkaro-backend.onrender.com/api/admin/overview", {
      headers: { "Authorization": "Bearer " + token }
    });
    const data = await response.json();

    if (!response.ok) {
      message.textContent = data.message;
      message.style.color = "red";
      return;
    }

    allUsers = data.users;

    document.getElementById("totalUsers").textContent = data.users.length;
    document.getElementById("totalBookings").textContent = data.bookings.length;

    const pendingCount = allUsers.filter(
      account => account.role === "provider" && !account.is_approved
    ).length;
    document.getElementById("pendingTab").textContent =
      "Pending Requests (" + pendingCount + ")";

    if (data.bookings.length === 0) {
      bookingsBox.innerHTML = "<p>No bookings yet.</p>";
    } else {
      bookingsBox.innerHTML = data.bookings.map(booking => {
        const date = new Date(booking.booking_date).toLocaleDateString("en-IN");
        return `
          <div class="booking-card">
            <h3>${booking.service_name} — ₹${booking.price}</h3>
            <p><strong>Customer:</strong> ${booking.customer_name} (${booking.mobile})</p>
            <p><strong>Provider:</strong> ${booking.provider_name || "Not assigned yet"}</p>
            <p><strong>When:</strong> ${date} at ${friendlyTime(booking.booking_time)}</p>
            <p><strong>Status:</strong> ${booking.status}</p>
          </div>`;
      }).join("");
    }

    showTab(currentTab);
  } catch (error) {
    message.textContent = "Could not connect to the server.";
    message.style.color = "red";
  }
}

// Approve a pending provider
async function approveProvider(userId) {
  try {
    const response = await fetch(`https://fixkaro-backend.onrender.com/api/admin/users/${userId}/approve`, {
      method: "PATCH",
      headers: { "Authorization": "Bearer " + token }
    });

    const data = await response.json();
    message.textContent = data.message;
    message.style.color = response.ok ? "green" : "red";
    loadAdmin();
  } catch (error) {
    message.textContent = "Could not connect to the server.";
    message.style.color = "red";
  }
}

// Block or unblock a user
async function toggleBlock(userId, blocked) {
  try {
    const response = await fetch(`https://fixkaro-backend.onrender.com/api/admin/users/${userId}/block`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + token
      },
      body: JSON.stringify({ blocked })
    });

    const data = await response.json();
    message.textContent = data.message;
    message.style.color = response.ok ? "green" : "red";
    loadAdmin();
  } catch (error) {
    message.textContent = "Could not connect to the server.";
    message.style.color = "red";
  }
}

loadAdmin();
