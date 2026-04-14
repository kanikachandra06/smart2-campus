// ── Auth JS ──────────────────────────────

function switchRole(role) {
  document.getElementById("form-student").classList.toggle("hidden", role !== "student");
  document.getElementById("form-teacher").classList.toggle("hidden", role !== "teacher");
  document.getElementById("tab-student").classList.toggle("active", role === "student");
  document.getElementById("tab-teacher").classList.toggle("active", role === "teacher");
}

function showError(id, msg) {
  const el = document.getElementById(id);
  el.textContent = msg;
  el.classList.add("show");
}
function hideError(id) {
  document.getElementById(id).classList.remove("show");
}

async function loginStudent() {
  hideError("s-error");
  const roll = document.getElementById("s-roll").value.trim();
  const password = document.getElementById("s-password").value.trim();
  if (!roll || !password) return showError("s-error", "Please fill in both fields.");

  const btn = document.getElementById("s-btn-text");
  btn.textContent = "Logging in...";

  try {
    const res = await fetch("/login/student", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roll, password })
    });
    const data = await res.json();
    if (res.ok) {
      btn.textContent = "✅ Success! Redirecting...";
      window.location.href = data.redirect;
    } else {
      showError("s-error", data.error || "Login failed.");
      btn.textContent = "Login as Student";
    }
  } catch (e) {
    showError("s-error", "Server error. Make sure the Flask server is running.");
    btn.textContent = "Login as Student";
  }
}

async function loginTeacher() {
  hideError("t-error");
  const name = document.getElementById("t-name").value.trim();
  const teacher_id = document.getElementById("t-id").value.trim();
  if (!name || !teacher_id) return showError("t-error", "Please fill in both fields.");

  const btn = document.getElementById("t-btn-text");
  btn.textContent = "Logging in...";

  try {
    const res = await fetch("/login/teacher", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, teacher_id })
    });
    const data = await res.json();
    if (res.ok) {
      btn.textContent = "✅ Success! Redirecting...";
      window.location.href = data.redirect;
    } else {
      showError("t-error", data.error || "Login failed.");
      btn.textContent = "Login as Teacher";
    }
  } catch (e) {
    showError("t-error", "Server error. Make sure the Flask server is running.");
    btn.textContent = "Login as Teacher";
  }
}

// Allow Enter key to submit
document.addEventListener("keydown", e => {
  if (e.key === "Enter") {
    if (!document.getElementById("form-student").classList.contains("hidden")) loginStudent();
    else loginTeacher();
  }
});
