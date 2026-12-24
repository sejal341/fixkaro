// Read the service, provider and price from the page link
const params = new URLSearchParams(window.location.search);
const service = params.get("service") || "Service";
const providerId = params.get("providerId");
const providerName = params.get("providerName") || "";
const price = params.get("price") || "0";

document.getElementById("serviceName").textContent =
  providerName ? `${service} by ${providerName}` : service;
document.getElementById("servicePrice").textContent = "Starting at ₹" + price;

// Save the booking in the database when the form is submitted
document.getElementById("bookingForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  const message = document.getElementById("bookingMessage");
  const token = localStorage.getItem("fixkaroToken");

  if (!token) {
    message.textContent = "Please login first to book a service.";
    message.style.color = "red";
    setTimeout(() => {
      window.location.href = "login.html";
    }, 1500);
    return;
  }

  if (!providerId) {
    message.textContent = "Please choose a provider first.";
    message.style.color = "red";
    return;
  }

  const name = document.getElementById("customerName").value.trim();
  const mobile = document.getElementById("customerPhone").value.trim();
  const address = document.getElementById("customerAddress").value.trim();
  const date = document.getElementById("bookingDate").value;
  const time = document.getElementById("bookingTime").value;
  const problem = document.getElementById("problem").value.trim();

  message.textContent = "Saving your booking...";
  message.style.color = "black";

  try {
    const response = await fetch("https://fixkaro-backend.onrender.com/api/bookings", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + token
      },
      body: JSON.stringify({
        service: service,
        providerId: Number(providerId),
        name: name,
        mobile: mobile,
        address: address,
        date: date,
        time: time,
        problem: problem
      })
    });

    const data = await response.json();

    if (!response.ok) {
      message.textContent = data.message;
      message.style.color = "red";
      return;
    }

    message.textContent = `Thank you, ${name}! Your ${service} booking with ${providerName} is confirmed for ${date} at ${time}.`;
    message.style.color = "green";
    document.getElementById("bookingForm").reset();
  } catch (error) {
    message.textContent = "Could not connect to the server. Please try again.";
    message.style.color = "red";
  }
});