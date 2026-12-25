// My bookings page: customer bookings and ratings
const token = localStorage.getItem("fixkaroToken");
const user = JSON.parse(localStorage.getItem("fixkaroUser") || "null");
const message = document.getElementById("bookingsMessage");
const bookingsBox = document.getElementById("myBookingsList");

// Only a logged-in customer can open this page
if (!token || !user || user.role !== "customer") {
  window.location.href = "login.html";
}

// Logout button
document.getElementById("logoutBtn").addEventListener("click", () => {
  localStorage.removeItem("fixkaroToken");
  localStorage.removeItem("fixkaroUser");
  window.location.href = "login.html";
});

// Show the time with AM or PM, for example 2:00 PM
function friendlyTime(time) {
  if (!time) return "";
  const parts = time.slice(0, 5).split(":");
  let hour = Number(parts[0]);
  const period = hour >= 12 ? "PM" : "AM";
  hour = hour % 12 || 12;
  return hour + ":" + parts[1] + " " + period;
}

// Load the customer bookings from the backend
async function loadMyBookings() {
  bookingsBox.innerHTML = "<p>Loading your bookings...</p>";

  try {
    const response = await fetch("https://fixkaro-backend.onrender.com/api/my-bookings", {
      headers: { "Authorization": "Bearer " + token }
    });
    const data = await response.json();

    if (!data.bookings || data.bookings.length === 0) {
      bookingsBox.innerHTML = "<p>You have no bookings yet.</p>";
      return;
    }

    bookingsBox.innerHTML = data.bookings.map(booking => {
      const date = new Date(booking.booking_date).toLocaleDateString("en-IN");
      let reviewHtml = "";

      if (booking.status === "completed") {
        const stars = booking.rating ? "★".repeat(booking.rating) + "☆".repeat(5 - booking.rating) : "";
        reviewHtml = `
          ${booking.rating ? `<p><strong>Your rating:</strong> ${stars}${booking.is_edited ? " (Edited)" : ""}</p>
          <p>${booking.review_text || ""}</p>` : ""}
          <label>Rate this service</label>
          <select id="rating-${booking.id}">
            <option value="5" ${booking.rating === 5 ? "selected" : ""}>5 stars - Excellent</option>
            <option value="4" ${booking.rating === 4 ? "selected" : ""}>4 stars - Good</option>
            <option value="3" ${booking.rating === 3 ? "selected" : ""}>3 stars - Average</option>
            <option value="2" ${booking.rating === 2 ? "selected" : ""}>2 stars - Poor</option>
            <option value="1" ${booking.rating === 1 ? "selected" : ""}>1 star - Very poor</option>
          </select>
          <textarea id="review-${booking.id}" placeholder="Write a short review (optional)">${booking.review_text || ""}</textarea>
          <button class="accept-btn" onclick="saveReview(${booking.id})">${booking.rating ? "Update Rating" : "Submit Rating"}</button>
          ${booking.rating ? `<button class="reject-btn" onclick="deleteReview(${booking.id})">Delete Rating</button>` : ""}`;
      }

      return `
        <div class="booking-card">
          <h3>${booking.service_name} — ₹${booking.price}</h3>
          <p><strong>When:</strong> ${date} at ${friendlyTime(booking.booking_time)}</p>
          <p><strong>Problem:</strong> ${booking.problem || "Not described"}</p>
          <p><strong>Provider:</strong> ${booking.provider_name || "Not assigned yet"}</p>
          <p><strong>Status:</strong> ${booking.status}</p>
          ${reviewHtml}
        </div>`;
    }).join("");
  } catch (error) {
    bookingsBox.innerHTML = "<p>Could not load your bookings.</p>";
  }
}

// Save or update a rating
async function saveReview(bookingId) {
  const rating = Number(document.getElementById("rating-" + bookingId).value);
  const reviewText = document.getElementById("review-" + bookingId).value.trim();

  try {
    const response = await fetch(`https://fixkaro-backend.onrender.com/api/bookings/${bookingId}/review`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + token
      },
      body: JSON.stringify({ rating, reviewText })
    });

    const data = await response.json();
    message.textContent = data.message;
    message.style.color = response.ok ? "green" : "red";
    loadMyBookings();
  } catch (error) {
    message.textContent = "Could not connect to the server.";
    message.style.color = "red";
  }
}

// Delete a rating
async function deleteReview(bookingId) {
  try {
    const response = await fetch(`https://fixkaro-backend.onrender.com/api/bookings/${bookingId}/review`, {
      method: "DELETE",
      headers: { "Authorization": "Bearer " + token }
    });

    const data = await response.json();
    message.textContent = data.message;
    message.style.color = response.ok ? "green" : "red";
    loadMyBookings();
  } catch (error) {
    message.textContent = "Could not connect to the server.";
    message.style.color = "red";
  }
}

loadMyBookings();