// FixKaro backend server
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { Pool } = require("pg");

const app = express();
const PORT = process.env.PORT || 5000;

// Connect to the PostgreSQL database on Supabase
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

// Allow the frontend pages to talk to this backend
app.use(cors());

// Allow the server to read JSON data from forms
app.use(express.json());

// Home route: checks that the server is running
app.get("/", (req, res) => {
  res.send("FixKaro backend is running");
});

// Database check route: asks the database for the current time
app.get("/api/db-check", async (req, res) => {
  try {
    const result = await pool.query("SELECT NOW() AS current_time");
    res.json({
      status: "Database connected",
      current_time: result.rows[0].current_time
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ status: "Database connection failed" });
  }
});

// Signup route: creates a customer or provider account
app.post("/api/signup", async (req, res) => {
  const { name, mobile, email, role, password } = req.body;

  if (!name || !mobile || !email || !role || !password) {
    return res.status(400).json({ message: "Please fill all the fields." });
  }

  if (role !== "customer" && role !== "provider") {
    return res.status(400).json({ message: "Please choose Customer or Provider." });
  }

  if (password.length < 6) {
    return res.status(400).json({ message: "Password must be at least 6 characters." });
  }

  try {
    const passwordHash = await bcrypt.hash(password, 10);

    const result = await pool.query(
      `INSERT INTO users (name, mobile, email, password_hash, role)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, name, email, role`,
      [name, mobile, email.toLowerCase(), passwordHash, role]
    );

    res.status(201).json({
      message: "Account created successfully.",
      user: result.rows[0]
    });
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({ message: "This email is already registered. Please login." });
    }
    console.error(error);
    res.status(500).json({ message: "Something went wrong. Please try again." });
  }
});

// Login route: checks email and password, then gives a login token
app.post("/api/login", async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: "Please enter your email and password." });
  }

  try {
    const result = await pool.query(
      "SELECT id, name, email, password_hash, role, is_blocked FROM users WHERE email = $1",
      [email.toLowerCase()]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    const user = result.rows[0];
    const passwordMatches = await bcrypt.compare(password, user.password_hash);

    if (!passwordMatches) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    if (user.is_blocked) {
      return res.status(403).json({ message: "Your account has been blocked. Please contact FixKaro." });
    }

    const token = jwt.sign(
      { id: user.id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.json({
      message: "Login successful.",
      token: token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Something went wrong. Please try again." });
  }
});

// Check the login token before allowing protected work
function checkLogin(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    return res.status(401).json({ message: "Please login first." });
  }

  const token = authHeader.split(" ")[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({ message: "Your login has expired. Please login again." });
  }
}

// Booking route: saves a customer booking for the chosen provider
app.post("/api/bookings", checkLogin, async (req, res) => {
  if (req.user.role !== "customer") {
    return res.status(403).json({ message: "Only customers can book a service." });
  }

  const { service, providerId, name, mobile, address, date, time, problem } = req.body;

  if (!service || !providerId || !name || !mobile || !address || !date || !time) {
    return res.status(400).json({ message: "Please fill all the booking details." });
  }
  // Check the mobile number: Indian 10-digit number starting with 6, 7, 8 or 9
let cleanMobile = String(mobile).replace(/[\s-]/g, "");

if (cleanMobile.startsWith("+91")) {
  cleanMobile = cleanMobile.slice(3);
} else if (cleanMobile.length === 12 && cleanMobile.startsWith("91")) {
  cleanMobile = cleanMobile.slice(2);
}

if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
  return res.status(400).json({ message: "Please enter a valid 10-digit mobile number." });
}

// Check the booking date and time are not in the past (India time)
const bookingDateTime = new Date(date + "T" + String(time).slice(0, 5) + ":00+05:30");

if (isNaN(bookingDateTime.getTime()) || bookingDateTime <= new Date()) {
  return res.status(400).json({ message: "Please choose a future date and time." });
}

  try {
    const providerResult = await pool.query(
      `SELECT id, name, price FROM users
       WHERE id = $1 AND role = 'provider' AND service = $2
         AND is_blocked = FALSE AND is_approved = TRUE`,
      [providerId, service]
    );

    if (providerResult.rows.length === 0) {
      return res.status(404).json({ message: "This provider is not available. Please choose another." });
    }

    const provider = providerResult.rows[0];

    const result = await pool.query(
      `INSERT INTO bookings
        (customer_id, provider_id, service_name, price, customer_name, mobile, address, booking_date, booking_time, problem)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id, service_name, booking_date, booking_time, status`,
      [req.user.id, provider.id, service, provider.price, name, cleanMobile, address, date, time, problem || ""]
    );

    res.status(201).json({
      message: "Booking confirmed.",
      booking: result.rows[0]
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Could not save the booking. Please try again." });
  }
});

// Provider profile route: saves the provider service, price and available time
app.put("/api/provider/profile", checkLogin, async (req, res) => {
  if (req.user.role !== "provider") {
    return res.status(403).json({ message: "Only providers can set a service." });
  }

  const { service, price, availableFrom } = req.body;

  if (!service || !price || !availableFrom) {
    return res.status(400).json({ message: "Please choose a service, price and available time." });
  }

  try {
    const result = await pool.query(
      "UPDATE users SET service = $1, price = $2, available_from = $3 WHERE id = $4 RETURNING id, name, service, price, available_from",
      [service, price, availableFrom, req.user.id]
    );

    res.json({ message: "Profile saved.", provider: result.rows[0] });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Could not save the profile." });
  }
});

// Provider bookings route: bookings sent to this provider
app.get("/api/provider/bookings", checkLogin, async (req, res) => {
  if (req.user.role !== "provider") {
    return res.status(403).json({ message: "Only providers can see these bookings." });
  }

  try {
    const providerResult = await pool.query(
      "SELECT service, price, available_from, is_approved FROM users WHERE id = $1",
      [req.user.id]
    );
    const provider = providerResult.rows[0];

    const result = await pool.query(
      `SELECT id, service_name, price, customer_name, mobile, address,
              booking_date, booking_time, problem, status
       FROM bookings
       WHERE provider_id = $1
       ORDER BY created_at DESC, id DESC`,
      [req.user.id]
    );

    res.json({ provider: provider, bookings: result.rows });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Could not load bookings." });
  }
});

// Booking status route: provider accepts, rejects or completes a booking
app.patch("/api/bookings/:id/status", checkLogin, async (req, res) => {
  if (req.user.role !== "provider") {
    return res.status(403).json({ message: "Only providers can change booking status." });
  }

  const bookingId = req.params.id;
  const { status } = req.body;

  if (status !== "accepted" && status !== "rejected" && status !== "completed") {
    return res.status(400).json({ message: "Invalid status." });
  }

  try {
    let result;

    if (status === "accepted" || status === "rejected") {
      result = await pool.query(
        `UPDATE bookings
         SET status = $1
         WHERE id = $2 AND status = 'pending' AND provider_id = $3
         RETURNING id, status`,
        [status, bookingId, req.user.id]
      );
    } else {
      result = await pool.query(
        `UPDATE bookings
         SET status = 'completed'
         WHERE id = $1 AND status = 'accepted' AND provider_id = $2
         RETURNING id, status`,
        [bookingId, req.user.id]
      );
    }

    if (result.rows.length === 0) {
      return res.status(400).json({ message: "This booking cannot be changed now." });
    }

    res.json({ message: "Booking updated.", booking: result.rows[0] });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Could not update the booking." });
  }
});

// My bookings route: bookings made by the logged-in customer,
// with their review if they have written one
app.get("/api/my-bookings", checkLogin, async (req, res) => {
  if (req.user.role !== "customer") {
    return res.status(403).json({ message: "Only customers can see these bookings." });
  }

  try {
    const result = await pool.query(
      `SELECT b.id, b.service_name, b.price, b.booking_date, b.booking_time,
              b.problem, b.status, u.name AS provider_name,
              r.rating, r.review_text, r.is_edited
       FROM bookings b
       LEFT JOIN users u ON u.id = b.provider_id
       LEFT JOIN reviews r ON r.booking_id = b.id
       WHERE b.customer_id = $1
       ORDER BY b.created_at DESC, b.id DESC`,
      [req.user.id]
    );

    res.json({ bookings: result.rows });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Could not load your bookings." });
  }
});

// Review route: customer rates a completed booking.
// Writing again edits the same review.
app.post("/api/bookings/:id/review", checkLogin, async (req, res) => {
  if (req.user.role !== "customer") {
    return res.status(403).json({ message: "Only customers can write a review." });
  }

  const bookingId = req.params.id;
  const { rating, reviewText } = req.body;

  if (!rating || rating < 1 || rating > 5) {
    return res.status(400).json({ message: "Please choose a rating from 1 to 5 stars." });
  }

  try {
    const bookingResult = await pool.query(
      "SELECT id, provider_id, status FROM bookings WHERE id = $1 AND customer_id = $2",
      [bookingId, req.user.id]
    );

    if (bookingResult.rows.length === 0) {
      return res.status(404).json({ message: "Booking not found." });
    }

    const booking = bookingResult.rows[0];

    if (booking.status !== "completed") {
      return res.status(400).json({ message: "You can rate after the work is completed." });
    }

    await pool.query(
      `INSERT INTO reviews (booking_id, customer_id, provider_id, rating, review_text)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (booking_id)
       DO UPDATE SET rating = $4, review_text = $5, is_edited = TRUE, updated_at = NOW()`,
      [bookingId, req.user.id, booking.provider_id, rating, reviewText || ""]
    );

    res.json({ message: "Thank you for your rating." });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Could not save your rating." });
  }
});

// Delete review route: customer removes their own review
app.delete("/api/bookings/:id/review", checkLogin, async (req, res) => {
  if (req.user.role !== "customer") {
    return res.status(403).json({ message: "Only customers can delete a review." });
  }

  try {
    const result = await pool.query(
      "DELETE FROM reviews WHERE booking_id = $1 AND customer_id = $2 RETURNING id",
      [req.params.id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Review not found." });
    }

    res.json({ message: "Review deleted." });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Could not delete the review." });
  }
});

// Admin overview route: all users and bookings for the admin dashboard
app.get("/api/admin/overview", checkLogin, async (req, res) => {
  if (req.user.role !== "admin") {
    return res.status(403).json({ message: "Only the admin can see this page." });
  }

  try {
    const usersResult = await pool.query(
      `SELECT id, name, mobile, email, role, service, price, is_blocked, is_approved, created_at
       FROM users
       ORDER BY id`
    );

    const bookingsResult = await pool.query(
      `SELECT b.id, b.service_name, b.price, b.customer_name, b.mobile,
              b.booking_date, b.booking_time, b.status,
              u.name AS provider_name
       FROM bookings b
       LEFT JOIN users u ON u.id = b.provider_id
       ORDER BY b.id DESC`
    );

    res.json({ users: usersResult.rows, bookings: bookingsResult.rows });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Could not load the admin dashboard." });
  }
});

// Admin approve route: approve a pending provider
app.patch("/api/admin/users/:id/approve", checkLogin, async (req, res) => {
  if (req.user.role !== "admin") {
    return res.status(403).json({ message: "Only the admin can do this." });
  }

  try {
    const result = await pool.query(
      `UPDATE users SET is_approved = TRUE
       WHERE id = $1 AND role = 'provider'
       RETURNING id, name, is_approved`,
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Provider not found." });
    }

    res.json({ message: "Provider approved.", user: result.rows[0] });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Could not approve the provider." });
  }
});

// Admin block route: block or unblock a customer or provider
app.patch("/api/admin/users/:id/block", checkLogin, async (req, res) => {
  if (req.user.role !== "admin") {
    return res.status(403).json({ message: "Only the admin can do this." });
  }

  const { blocked } = req.body;

  try {
    const result = await pool.query(
      `UPDATE users SET is_blocked = $1
       WHERE id = $2 AND role <> 'admin'
       RETURNING id, name, is_blocked`,
      [blocked === true, req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "User not found." });
    }

    res.json({
      message: result.rows[0].is_blocked ? "User blocked." : "User unblocked.",
      user: result.rows[0]
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Could not update the user." });
  }
});

// Providers route: approved providers of one service, cheapest first
app.get("/api/providers", async (req, res) => {
  const service = req.query.service;

  if (!service) {
    return res.status(400).json({ message: "Please choose a service." });
  }

  try {
    const result = await pool.query(
      `SELECT u.id, u.name, u.service, u.price, u.available_from,
              COALESCE(AVG(r.rating), 0) AS average_rating,
              COUNT(r.id) AS review_count
       FROM users u
       LEFT JOIN reviews r ON r.provider_id = u.id
       WHERE u.role = 'provider' AND u.service = $1
         AND u.is_blocked = FALSE AND u.price IS NOT NULL
         AND u.is_approved = TRUE
       GROUP BY u.id
       ORDER BY u.price ASC, average_rating DESC`,
      [service]
    );

    res.json({ providers: result.rows });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Could not load providers." });
  }
});

// Services route: sends all services with their average rating
app.get("/api/services", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT s.id, s.name, s.description, s.price, s.icon,
              COALESCE(AVG(r.rating), 0) AS average_rating,
              COUNT(r.id) AS review_count
       FROM services s
       LEFT JOIN users u
         ON u.role = 'provider' AND u.service = s.name
         AND u.is_blocked = FALSE AND u.is_approved = TRUE
       LEFT JOIN reviews r ON r.provider_id = u.id
       GROUP BY s.id
       ORDER BY s.id`
    );
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Could not load services." });
  }
});

// Start the server
app.listen(PORT, () => {
  console.log("Server is running on port " + PORT);
});