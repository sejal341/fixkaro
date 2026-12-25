// Provider dashboard: bookings first, profile opens from the My Profile button
const token = localStorage.getItem("fixkaroToken");
const user = JSON.parse(localStorage.getItem("fixkaroUser") || "null");
const profileMessage = document.getElementById("profileMessage");
const dashboardMessage = document.getElementById("dashboardMessage");
const bookingsBox = document.getElementById("bookingsList");
const profileSummary = document.getElementById("profileSummary");
const profileStatus = document.getElementById("profileStatus");
const profileDetails = document.getElementById("profileDetails");
const profileForm = document.getElementById("profileForm");
const profileModal = document.getElementById("profileModal");
const myProfileBtn = document.getElementById("myProfileBtn");
const editProfileBtn = document.getElementById("editProfileBtn");
const cancelProfileBtn = document.getElementById("cancelProfileBtn");
const closeProfileBtn = document.getElementById("closeProfileBtn");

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

// Show the time in a friendly format, for example 4:20 PM
function friendlyTime(time) {
  if (!time) return "Not set";
  const parts = time.slice(0, 5).split(":");
  let hour = Number(parts[0]);
  const minute = parts[1];
  const period = hour >= 12 ? "PM" : "AM";
  hour = hour % 12 || 12;
  return hour + ":" + minute + " " + period;
}

// Open and close the profile popup and its edit form
function showProfileForm(show) {
  profileForm.classList.toggle("hidden", !show);
  profileDetails.classList.toggle("hidden", show);
  editProfileBtn.classList.toggle("hidden", show);
}

function openProfile(showForm) {
  profileModal.classList.remove("hidden");
  showProfileForm(showForm);
}

function closeProfile() {
  profileModal.classList.add("hidden");
  showProfileForm(false);
}

myProfileBtn.addEventListener("click", () => openProfile(false));
editProfileBtn.addEventListener("click", () => showProfileForm(true));
cancelProfileBtn.addEventListener("click", () => showProfileForm(false));
closeProfileBtn.addEventListener("click", closeProfile);
profileModal.addEventListener("click", (e) => {
  if (e.target === profileModal) closeProfile();
});

// Fill the profile summary and the popup details
function updateProfileSummary(provider) {
  if (!provider || !provider.service) {
    profileSummary.textContent = "Complete your profile to start receiving bookings.";
    profileStatus.textContent = "Profile incomplete";
    profileStatus.className = "status-tag status-pending";
    profileDetails.innerHTML = "<p>Your service, price and available time are not set yet.</p>";
    editProfileBtn.textContent = "Complete Profile";
    openProfile(true);
    return;
  }

  profileSummary.textContent =
    provider.service + " • ₹" + provider.price + " • Available from " + friendlyTime(provider.available_from);

  if (provider.is_approved) {
    profileStatus.textContent = "Profile live";
    profileStatus.className = "status-tag status-live";
  } else {
    profileStatus.textContent = "Pending approval";
    profileStatus.className = "status-tag status-pending";
  }

  profileDetails.innerHTML = `
    <p><strong>Name:</strong> ${user.name}</p>
    <p><strong>Service:</strong> ${provider.service}</p>
    <p><strong>Starting price:</strong> ₹${provider.price}</p>
    <p><strong>Available from:</strong> ${friendlyTime(provider.available_from)}</p>`;

  editProfileBtn.textContent = "Edit Profile";
}

// Save the provider service, price and available time
profileForm.addEventListener("submit", async (e) => {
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
    profileMessage.textContent = data.message;
    profileMessage.style.color = response.ok ? "green" : "red";

    if (response.ok) {
      dashboardMessage.textContent = data.message;
      dashboardMessage.style.color = "green";
      closeProfile();
      loadBookings();
    }
  } catch (error) {
    profileMessage.textContent = "Could not connect to the server.";
    profileMessage.style.color = "red";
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

    if (data.provider) {
      if (data.provider.service) {
        document.getElementById("providerService").value = data.provider.service;
        document.getElementById("providerPrice").value = data.provider.price;
        document.getElementById("providerAvailableFrom").value =
          data.provider.available_from ? data.provider.available_from.slice(0, 5) : "";
      }
      updateProfileSummary(data.provider);
    }

    if (!data.bookings || data.bookings.length === 0) {
      bookingsBox.innerHTML = "<p>No bookings yet. Customers will see your profile after admin approval.</p>";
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
          <div class="booking-head">
            <h3>${booking.service_name} — ₹${booking.price}</h3>
            <span class="status-tag status-${booking.status}">${booking.status}</span>
          </div>
          <p><strong>Customer:</strong> ${booking.customer_name} (${booking.mobile})</p>
          <p><strong>Address:</strong> ${booking.address}</p>
          <p><strong>When:</strong> ${date} at ${booking.booking_time}</p>
          <p><strong>Problem:</strong> ${booking.problem || "Not described"}</p>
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
    dashboardMessage.textContent = data.message;
    dashboardMessage.style.color = response.ok ? "green" : "red";
    loadBookings();
  } catch (error) {
    dashboardMessage.textContent = "Could not connect to the server.";
    dashboardMessage.style.color = "red";
  }
}

loadBookings();