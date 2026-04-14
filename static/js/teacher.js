// ── Teacher Dashboard JS ──────────────────

function showSection(name) {
  document.querySelectorAll(".section").forEach(s => s.classList.remove("active"));
  document.querySelectorAll(".nav-item").forEach(n => n.classList.remove("active"));
  document.getElementById(`sec-${name}`).classList.add("active");
  document.querySelector(`[data-section="${name}"]`).classList.add("active");
  document.getElementById("page-title").textContent =
    name.charAt(0).toUpperCase() + name.slice(1);

  if (name === "students" && !window._studLoaded) { loadStudents(); window._studLoaded = true; }
  if (name === "attendance" && !window._attFormLoaded) { loadStudentSelect(); window._attFormLoaded = true; }
  if (name === "timetable" && !window._ttLoaded) { loadTimetable(); window._ttLoaded = true; }
  if (name === "notifications" && !window._notifsLoaded) { loadNotifications(); window._notifsLoaded = true; }
}

function toggleSidebar() {
  document.getElementById("sidebar").classList.toggle("open");
}

async function logout() {
  await fetch("/logout");
  window.location.href = "/";
}

// ── DASHBOARD ────────────────────────────
async function loadDashboard() {
  try {
    const res = await fetch("/teacher/dashboard");
    if (res.status === 401) { window.location.href = "/"; return; }
    const data = await res.json();

    document.getElementById("teacher-name").textContent = data.teacher.name;
    document.getElementById("user-name-top").textContent = data.teacher.name;
    document.getElementById("dash-students").textContent = data.total_students;
    document.getElementById("dash-notifs").textContent = data.total_notifications;

    const list = document.getElementById("t-dash-notif-list");
    list.innerHTML = data.recent_notifications.map(n => `
      <div class="notif-card" style="margin-bottom:0.6rem;">
        <div class="notif-title"><i class="ri-notification-3-line"></i> ${n.title}</div>
        <div class="notif-date"><i class="ri-time-line"></i> ${n.date}</div>
      </div>`).join("") || `<p style="color:var(--gray-400);font-size:0.88rem;">No notifications yet.</p>`;
  } catch (e) {
    console.error(e);
  }
}

// ── STUDENTS ─────────────────────────────
async function loadStudents() {
  const el = document.getElementById("students-content");
  try {
    const res = await fetch("/teacher/students");
    const data = await res.json();
    el.innerHTML = `
      <div class="table-wrap">
        <table>
          <thead><tr><th>#</th><th>Name</th><th>Roll No</th><th>Branch</th><th>Semester</th></tr></thead>
          <tbody>
            ${data.students.map((s, i) => `
              <tr>
                <td>${i+1}</td>
                <td><strong>${s.name}</strong></td>
                <td><code style="background:var(--blue-lt);color:var(--blue);padding:0.15rem 0.5rem;border-radius:4px;font-size:0.82rem;">${s.roll}</code></td>
                <td>${s.branch}</td>
                <td>Semester ${s.semester}</td>
              </tr>`).join("")}
          </tbody>
        </table>
      </div>`;
  } catch (e) {
    el.innerHTML = `<p style="color:var(--red);">Failed to load students.</p>`;
  }
}

// ── ATTENDANCE FORM ───────────────────────
async function loadStudentSelect() {
  try {
    const res = await fetch("/teacher/students");
    const data = await res.json();
    const sel = document.getElementById("att-student");
    sel.innerHTML = `<option value="">Select student...</option>` +
      data.students.map(s => `<option value="${s.id}">${s.name} (${s.roll})</option>`).join("");
  } catch (e) {
    console.error("Could not load student list for attendance form.");
  }
}

async function submitAttendance(method) {
  const msgEl = document.getElementById("att-msg");
  msgEl.className = "msg-box";
  msgEl.style.display = "none";

  const student_id = parseInt(document.getElementById("att-student").value);
  const subject = document.getElementById("att-subject").value.trim();
  const total_classes = parseInt(document.getElementById("att-total").value);
  const attended_classes = parseInt(document.getElementById("att-attended").value);

  if (!student_id || !subject || isNaN(total_classes) || isNaN(attended_classes)) {
    msgEl.textContent = "Please fill in all fields correctly.";
    msgEl.className = "msg-box error";
    return;
  }
  if (attended_classes > total_classes) {
    msgEl.textContent = "Attended classes cannot exceed total classes.";
    msgEl.className = "msg-box error";
    return;
  }

  try {
    const res = await fetch("/teacher/attendance", {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ student_id, subject, total_classes, attended_classes })
    });
    const data = await res.json();
    if (res.ok) {
      msgEl.textContent = "✅ " + data.message;
      msgEl.className = "msg-box success";
      document.getElementById("att-subject").value = "";
      document.getElementById("att-total").value = "";
      document.getElementById("att-attended").value = "";
    } else {
      msgEl.textContent = "❌ " + data.error;
      msgEl.className = "msg-box error";
    }
  } catch (e) {
    msgEl.textContent = "Server error. Please try again.";
    msgEl.className = "msg-box error";
  }
}

// ── TIMETABLE ────────────────────────────
let ttData = {};
async function loadTimetable() {
  const el = document.getElementById("t-timetable-content");
  try {
    const res = await fetch("/teacher/timetable");
    const data = await res.json();
    ttData = data.timetable;

    const days = ["Monday","Tuesday","Wednesday","Thursday","Friday"];
    const today = new Date().toLocaleDateString("en-US", { weekday: "long" });
    const tabs = days.map(d => `
      <button class="day-tab ${d === today ? "active today" : ""}"
        onclick="showDay('${d}', this)">${d.slice(0,3)}</button>`).join("");

    const firstDay = days.includes(today) ? today : "Monday";
    el.innerHTML = `<div class="timetable-tabs">${tabs}</div><div id="tt-slots">${renderSlots(firstDay)}</div>`;
  } catch (e) {
    el.innerHTML = `<p style="color:var(--red);">Failed to load timetable.</p>`;
  }
}

function showDay(day, btn) {
  document.querySelectorAll(".day-tab").forEach(t => t.classList.remove("active"));
  btn.classList.add("active");
  document.getElementById("tt-slots").innerHTML = renderSlots(day);
}

function renderSlots(day) {
  const slots = ttData[day] || [];
  if (!slots.length) return `<p style="color:var(--gray-400);padding:1rem 0;">No classes scheduled.</p>`;
  return `<div class="timetable-slots">${slots.map(s => `
    <div class="slot-card">
      <div class="slot-time"><i class="ri-time-line"></i> ${s.time_slot}</div>
      <div class="slot-info">
        <div class="slot-subject">${s.subject}</div>
        <div class="slot-meta"><i class="ri-user-star-line"></i> ${s.teacher}</div>
      </div>
      <div class="slot-room"><i class="ri-map-pin-line"></i> ${s.room}</div>
    </div>`).join("")}</div>`;
}

// ── NOTIFICATIONS ─────────────────────────
async function loadNotifications() {
  const el = document.getElementById("all-notifications");
  try {
    const res = await fetch("/student/notifications");
    const data = await res.json();
    el.innerHTML = data.notifications.map(n => `
      <div class="notif-card" style="margin-bottom:0.6rem;">
        <div class="notif-title"><i class="ri-notification-3-line"></i> ${n.title}</div>
        <div class="notif-msg">${n.message}</div>
        <div class="notif-date"><i class="ri-time-line"></i> ${n.date}</div>
      </div>`).join("") || `<p style="color:var(--gray-400);">No notifications yet.</p>`;
  } catch (e) {
    el.innerHTML = `<p style="color:var(--red);">Failed to load.</p>`;
  }
}

async function postNotification() {
  const title = document.getElementById("notif-title").value.trim();
  const message = document.getElementById("notif-msg").value.trim();
  const res_el = document.getElementById("notif-result");
  res_el.className = "msg-box";

  if (!title || !message) {
    res_el.textContent = "Both title and message are required.";
    res_el.className = "msg-box error";
    return;
  }

  try {
    const res = await fetch("/teacher/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, message })
    });
    const data = await res.json();
    if (res.ok) {
      res_el.textContent = "✅ " + data.message;
      res_el.className = "msg-box success";
      document.getElementById("notif-title").value = "";
      document.getElementById("notif-msg").value = "";
      window._notifsLoaded = false; // Reload on next visit
      loadNotifications(); // Refresh list
    } else {
      res_el.textContent = "❌ " + data.error;
      res_el.className = "msg-box error";
    }
  } catch (e) {
    res_el.textContent = "Server error.";
    res_el.className = "msg-box error";
  }
}

// ── INIT ─────────────────────────────────
window.addEventListener("DOMContentLoaded", loadDashboard);
