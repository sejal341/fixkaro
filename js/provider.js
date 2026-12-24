// Provider dashboard: profile and bookings
const token = localStorage.getItem("fixkaroToken");
const user = JSON.parse(localStorage.getItem("fixkaroUser") || "null");
const message = document.getElementById("providerMessage");
const bookingsBox = document.getElementById("bookingsList");

// Only a logged-in provider can open this page
if (!token || !user || user.role !== "provider") {
  window.location.href = "login.html";
}

document.getElementById("providerName").textContent = user ? user.name : "";

// Logout button
document.getElementById("logoutBtn").addEventListener("click", () => {
  localStorage.removeItem("fixkaroToken");
  localStorage.removeItem("fixkaroUser");
  window.location.href = "login.html";
});

// Save the provider service and price
document.getElementById("profileForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  const service = document.getElementById("providerService").value;
  const price = Number(document.getElementById("providerPrice").value);
  const availableFrom = document.getElementById("providerAvailableFrom").value;

  try {
    const response = await fetch("https://fixkaro-backend.onrender.com/api/provider/profile", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + token
      },
      body: JSON.stringify({ service, price, availableFrom })
    });

    const data = await response.json();
    message.textContent = data.message;
    message.style.color = response.ok ? "green" : "red";

    if (response.ok) {
      loadBookings();
    }
  } catch (error) {
    message.textContent = "Could not connect to the server.";
    message.style.color = "red";
  }
});

// Load bookings for this provider
async function loadBookings() {
  bookingsBox.innerHTML = "<p>Loading bookings...</p>";

  try {
    const response = await fetch("https://fixkaro-backend.onrender.com/api/provider/bookings", {
      headers: { "Authorization": "Bearer " + token }
    });
    const data = await response.json();

    if (data.provider && data.provider.service) {
      document.getElementById("providerService").value = data.provider.service;
      document.getElementById("providerPrice").value = data.provider.price;
      document.getElementById("providerAvailableFrom").value = data.provider.available_from ? data.provider.available_from.slice(0, 5) : "";
    }

    if (!data.bookings || data.bookings.length === 0) {
      bookingsBox.innerHTML = "<p>No bookings yet. Set your service above and check again.</p>";
      return;
    }

    bookingsBox.innerHTML = data.bookings.map(booking => {
      const date = new Date(booking.booking_date).toLocaleDateString("en-IN");
      let buttons = "";

      if (booking.status === "pending") {
        buttons = `
          <button class="accept-btn" onclick="changeStatus(${booking.id}, 'accepted')">Accept</button>
          <button class="reject-btn" onclick="changeStatus(${booking.id}, 'rejected')">Reject</button>`;
      } else if (booking.status === "accepted") {
        buttons = `
          <button class="accept-btn" onclick="changeStatus(${booking.id}, 'completed')">Mark Completed</button>`;
      }

      return `
        <div class="booking-card">
          <h3>${booking.service_name} — ₹${booking.price}</h3>
          <p><strong>Customer:</strong> ${booking.customer_name} (${booking.mobile})</p>
          <p><strong>Address:</strong> ${booking.address}</p>
          <p><strong>When:</strong> ${date} at ${booking.booking_time}</p>
          <p><strong>Problem:</strong> ${booking.problem || "Not described"}</p>
          <p><strong>Status:</strong> ${booking.status}</p>
          ${buttons}
        </div>`;
    }).join("");
  } catch (error) {
    bookingsBox.innerHTML = "<p>Could not load bookings.</p>";
  }
}

// Accept, reject or complete a booking
async function changeStatus(bookingId, status) {
  try {
    const response = await fetch(`https://fixkaro-backend.onrender.com/api/bookings/${bookingId}/status`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + token
      },
      body: JSON.stringify({ status })
    });

    const data = await response.json();
    message.textContent = data.message;
    message.style.color = response.ok ? "green" : "red";
    loadBookings();
  } catch (error) {
    message.textContent = "Could not connect to the server.";
    message.style.color = "red";
  }
}

loadBookings();