// Read the service, provider and price from the page link
const params = new URLSearchParams(window.location.search);
const service = params.get("service") || "Service";
const providerId = params.get("providerId");
const providerName = params.get("providerName") || "";
const price = params.get("price") || "0";
// Only a logged-in customer can open the booking page
const pageToken = localStorage.getItem("fixkaroToken");
let pageUser = null;

try {
  pageUser = JSON.parse(localStorage.getItem("fixkaroUser"));
} catch (error) {
  pageUser = null;
}

if (!pageToken || !pageUser || pageUser.role !== "customer") {
  sessionStorage.setItem("fixkaroAfterLogin", window.location.pathname + window.location.search);
  window.location.replace("login.html");
}

document.getElementById("serviceName").textContent =
  providerName ? `${service} by ${providerName}` : service;
document.getElementById("servicePrice").textContent = "Starting at ₹" + price;
// Do not allow a past date in the date picker
const today = new Date();
const todayText = today.getFullYear() + "-" +
  String(today.getMonth() + 1).padStart(2, "0") + "-" +
  String(today.getDate()).padStart(2, "0");
document.getElementById("bookingDate").min = todayText;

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
  const hour12 = Number(document.getElementById("bookingHour").value);
const minute = document.getElementById("bookingMinute").value;
const period = document.getElementById("bookingPeriod").value;

if (!hour12 || !minute || !period) {
  message.textContent = "Please choose the hour, minute and AM or PM.";
  message.style.color = "red";
  return;
}

// Convert 12-hour time to 24-hour time for the database
let hour24 = hour12 % 12;
if (period === "PM") hour24 += 12;

const time = String(hour24).padStart(2, "0") + ":" + minute;
const displayTime = hour12 + ":" + minute + " " + period;
  const problem = document.getElementById("problem").value.trim();
  // Check the mobile number before sending the booking
let cleanMobile = mobile.replace(/[\s-]/g, "");

if (cleanMobile.startsWith("+91")) {
  cleanMobile = cleanMobile.slice(3);
} else if (cleanMobile.length === 12 && cleanMobile.startsWith("91")) {
  cleanMobile = cleanMobile.slice(2);
}

if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
  message.textContent = "Please enter a valid 10-digit mobile number.";
  message.style.color = "red";
  document.getElementById("customerPhone").focus();
  return;
}

// Check the booking date and time are not in the past
const bookingDateTime = new Date(date + "T" + time + ":00");

if (isNaN(bookingDateTime.getTime()) || bookingDateTime <= new Date()) {
  message.textContent = "Please choose a future date and time.";
  message.style.color = "red";
  document.getElementById("bookingDate").focus();
  return;
}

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

    message.textContent = `Thank you, ${name}! Your ${service} booking with ${providerName} is confirmed for ${date} at ${displayTime}. Taking you to the home page...`;

message.style.color = "green";

document.getElementById("bookingForm").reset();

setTimeout(() => {

  window.location.replace("../index.html");

}, 2500);
  } catch (error) {
    message.textContent = "Could not connect to the server. Please try again.";
    message.style.color = "red";
  }
});

