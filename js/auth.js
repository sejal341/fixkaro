// Signup form: send the details to the backend
const signupForm = document.getElementById("signupForm");
if (signupForm) {
  signupForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const name = document.getElementById("signupName").value.trim();
    const mobile = document.getElementById("signupPhone").value.trim();
    const email = document.getElementById("signupEmail").value.trim();
    const role = document.getElementById("signupRole").value;
    const password = document.getElementById("signupPassword").value;
    const confirm = document.getElementById("signupConfirm").value;
    const message = document.getElementById("signupMessage");

    if (password.length < 6) {
      message.textContent = "Password must be at least 6 characters.";
      message.style.color = "red";
      return;
    }

    if (password !== confirm) {
      message.textContent = "Passwords do not match.";
      message.style.color = "red";
      return;
    }

    message.textContent = "Creating your account...";
    message.style.color = "black";

    try {
      const response = await fetch("https://fixkaro-backend.onrender.com/api/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, mobile, email, role, password })
      });

      const data = await response.json();

      if (!response.ok) {
        message.textContent = data.message;
        message.style.color = "red";
        return;
      }

      message.textContent = "Account created successfully. Please login.";
      message.style.color = "green";
      signupForm.reset();
    } catch (error) {
      message.textContent = "Could not connect to the server. Please try again.";
      message.style.color = "red";
    }
  });
}

// Login form: check the account with the backend
const loginForm = document.getElementById("loginForm");
if (loginForm) {
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;
    const message = document.getElementById("loginMessage");

    message.textContent = "Logging in...";
    message.style.color = "black";

    try {
      const response = await fetch("https://fixkaro-backend.onrender.com/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });

      const data = await response.json();

      if (!response.ok) {
        message.textContent = data.message;
        message.style.color = "red";
        return;
      }

      // Save the login token and user details in the browser
      localStorage.setItem("fixkaroToken", data.token);
      localStorage.setItem("fixkaroUser", JSON.stringify(data.user));

      message.textContent = "Login successful. Welcome, " + data.user.name + "!";
      message.style.color = "green";

      // Go to the home page after a short pause
      // Providers go to their dashboard, others go to the home page
// Each role goes to its own page after login
setTimeout(() => {

  const afterLogin = sessionStorage.getItem("fixkaroAfterLogin");

  sessionStorage.removeItem("fixkaroAfterLogin");

  if (data.user.role === "customer" && afterLogin) {

    window.location.replace(afterLogin);

  } else if (data.user.role === "provider") {

    window.location.replace("provider.html");

  } else if (data.user.role === "admin") {

    window.location.replace("admin.html");

  } else {

    window.location.replace("../index.html");

  }

}, 1000);
    } catch (error) {
      message.textContent = "Could not connect to the server. Please try again.";
      message.style.color = "red";
    }
  });
}