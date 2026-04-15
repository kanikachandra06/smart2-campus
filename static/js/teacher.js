// ── Teacher Dashboard JS ──────────────────

function showSection(name) {
  document.querySelectorAll(".section").forEach(s => s.classList.remove("active"));
  document.querySelectorAll(".nav-item").forEach(n => n.classList.remove("active"));
  document.getElementById(`sec-${name}`).classList.add("active");
  document.querySelector(`[data-section="${name}"]`).classList.add("active");

  const titleEl = document.getElementById("page-title");
  if (titleEl) titleEl.textContent = name.charAt(0).toUpperCase() + name.slice(1);

  if (name === "students" && !window._studLoaded) { loadStudents(); window._studLoaded = true; }
  if (name === "attendance" && !window._attFormLoaded) { loadStudentSelect(); window._attFormLoaded = true; }
  if (name === "exams" && !window._examFormLoaded) { loadExamStudentSelect(); window._examFormLoaded = true; }
  if (name === "fees" && !window._feesFormLoaded) { loadStudentFeeSelect(); window._feesFormLoaded = true; }
  if (name === "timetable" && !window._ttLoaded) { loadTimetable(); window._ttLoaded = true; }
  if (name === "support" && !window._suppLoaded) { loadAdminTickets(); window._suppLoaded = true; }
  if (name === "notifications" && !window._notifsLoaded) { loadNotifications(); window._notifsLoaded = true; }
  if (name === "settings" && !window._settingsLoaded) { loadProfile(); window._settingsLoaded = true; }
}

function toggleSidebar() {
  document.getElementById("sidebar").classList.toggle("open");
}

function toggleTheme() {
  const isDark = document.documentElement.getAttribute("data-theme") === "dark";
  const newTheme = isDark ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", newTheme);
  localStorage.setItem("erp-theme", newTheme);
  
  const icon = document.querySelector("#theme-toggle i");
  if (icon) {
    icon.className = newTheme === "dark" ? "ri-sun-line" : "ri-moon-line";
  }
}

// Load theme on startup
(() => {
  const savedTheme = localStorage.getItem("erp-theme") || "light";
  document.documentElement.setAttribute("data-theme", savedTheme);
  window.addEventListener("DOMContentLoaded", () => {
    const icon = document.querySelector("#theme-toggle i");
    if (icon) icon.className = savedTheme === "dark" ? "ri-sun-line" : "ri-moon-line";
  });
})();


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
          <thead><tr><th>#</th><th>Name</th><th>Roll No</th><th>Branch</th><th>Semester</th><th>Actions</th></tr></thead>
          <tbody>
            ${data.students.map((s, i) => `
              <tr>
                <td>${i+1}</td>
                <td><strong>${s.name}</strong></td>
                <td><code style="background:var(--blue-lt);color:var(--blue);padding:0.15rem 0.5rem;border-radius:4px;font-size:0.82rem;">${s.roll}</code></td>
                <td>${s.branch}</td>
                <td>Semester ${s.semester}</td>
                <td>
                  <button class="btn-text" style="color:var(--red); font-size:1.1rem; padding:0;" onclick="deleteStudent(${s.id}, '${s.name}')" title="Delete Student">
                    <i class="ri-delete-bin-line"></i>
                  </button>
                </td>
              </tr>`).join("")}
          </tbody>
        </table>
      </div>`;
  } catch (e) {
    el.innerHTML = `<p style="color:var(--red);">Failed to load students.</p>`;
  }
}

async function deleteStudent(id, name) {
  if (!confirm(`Are you sure you want to permanently delete the student "${name}"?\nThis action will also remove their dashboard, attendance, and fee history.`)) {
    return;
  }
  
  try {
    const res = await fetch(`/teacher/student/${id}`, {
      method: "DELETE"
    });
    const data = await res.json();
    
    if (res.ok) {
      alert("✅ " + data.message);
      loadStudents(); // Refresh the list
    } else {
      alert("❌ " + data.error);
    }
  } catch (e) {
    alert("❌ Server error while trying to delete.");
  }
}

function toggleAddStudentForm() {
  const container = document.getElementById("add-student-form-container");
  const msgEl = document.getElementById("add-stu-msg");
  if (container.style.display === "none") {
    container.style.display = "block";
    msgEl.className = "msg-box";
    msgEl.innerHTML = "";
  } else {
    container.style.display = "none";
  }
}

async function submitNewStudent() {
  const name = document.getElementById("new-stu-name").value.trim();
  const roll = document.getElementById("new-stu-roll").value.trim();
  const password = roll; // Default to roll number
  const branch = document.getElementById("new-stu-branch").value.trim();
  const semester = document.getElementById("new-stu-sem").value.trim();
  
  const msgEl = document.getElementById("add-stu-msg");
  msgEl.className = "msg-box";
  
  if (!name || !roll || !branch || !semester) {
    msgEl.textContent = "Please fill in all fields.";
    msgEl.classList.add("error");
    return;
  }

  msgEl.textContent = "Processing...";
  msgEl.classList.remove("error", "success");
  
  try {
    const res = await fetch("/teacher/add_student", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, roll, password, branch, semester })
    });
    const data = await res.json();
    if (res.ok) {
      msgEl.textContent = "✅ " + data.message;
      msgEl.classList.add("success");
      
      // Clear inputs
      document.getElementById("new-stu-name").value = "";
      document.getElementById("new-stu-roll").value = "";
      document.getElementById("new-stu-branch").value = "";
      document.getElementById("new-stu-sem").value = "";
      
      // Refresh list after brief delay
      setTimeout(() => {
        toggleAddStudentForm();
        loadStudents();
      }, 1500);
      
    } else {
      msgEl.textContent = "❌ " + data.error;
      msgEl.classList.add("error");
    }
  } catch (e) {
    msgEl.textContent = "Server error. Please try again.";
    msgEl.classList.add("error");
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

// ── FEES FORM ─────────────────────────────
async function loadStudentFeeSelect() {
  try {
    const res = await fetch("/teacher/students");
    const data = await res.json();
    const sel = document.getElementById("fee-student");
    sel.innerHTML = `<option value="">Select student...</option>` +
      data.students.map(s => `<option value="${s.id}">${s.name} (${s.roll})</option>`).join("");
  } catch (e) {
    console.error("Could not load student list for fees form.");
  }
}

async function fetchStudentFee() {
  const student_id = document.getElementById("fee-student").value;
  const msgEl = document.getElementById("fee-msg");
  msgEl.className = "msg-box";
  
  if (!student_id) {
    document.getElementById("fee-total").value = "";
    document.getElementById("fee-paid").value = "";
    return;
  }
  
  try {
    const res = await fetch(`/teacher/fees/${student_id}`);
    const data = await res.json();
    if (res.ok && data.fee) {
      document.getElementById("fee-total").value = data.fee.total_fee;
      document.getElementById("fee-paid").value = data.fee.paid_fee;
    } else {
       // defaults 
      document.getElementById("fee-total").value = "85000";
      document.getElementById("fee-paid").value = "0";
    }
  } catch (e) {
    console.error("Could not fetch fees.");
  }
}

async function submitFeeUpdate() {
  const msgEl = document.getElementById("fee-msg");
  msgEl.className = "msg-box";
  
  const student_id = parseInt(document.getElementById("fee-student").value);
  const total_fee = parseFloat(document.getElementById("fee-total").value);
  const paid_fee = parseFloat(document.getElementById("fee-paid").value);

  if (!student_id || isNaN(total_fee) || isNaN(paid_fee)) {
    msgEl.textContent = "Please fill in all fields correctly.";
    msgEl.classList.add("error");
    return;
  }
  if (paid_fee > total_fee) {
    msgEl.textContent = "Paid amount cannot exceed total fee allocation.";
    msgEl.classList.add("error");
    return;
  }

  msgEl.textContent = "Updating...";
  msgEl.classList.remove("error", "success");

  try {
    const res = await fetch("/teacher/fees", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ student_id, total_fee, paid_fee })
    });
    const data = await res.json();
    if (res.ok) {
      msgEl.textContent = "✅ " + data.message;
      msgEl.classList.add("success");
    } else {
      msgEl.textContent = "❌ " + data.error;
      msgEl.classList.add("error");
    }
  } catch (e) {
    msgEl.textContent = "Server error. Please try again.";
    msgEl.classList.add("error");
  }
}

async function loadAdminTickets() {
  const el = document.getElementById("admin-tickets-content");
  el.innerHTML = '<p style="color:var(--gray-400);">Loading tickets...</p>';
  try {
    const res = await fetch("/teacher/tickets");
    const data = await res.json();
    if (!data.tickets || !data.tickets.length) {
      el.innerHTML = `<p style="color:var(--gray-400);">No tickets raised yet.</p>`;
      return;
    }
    el.innerHTML = `<div class="table-wrap" style="max-height: 500px; overflow-y: auto;">
      <table style="width: 100%; text-align: left; border-collapse: collapse;">
        <thead>
          <tr>
            <th style="padding: 12px; border-bottom: 2px solid var(--gray-200); color:var(--gray-600);">Student</th>
            <th style="padding: 12px; border-bottom: 2px solid var(--gray-200); color:var(--gray-600);">Subject & Message</th>
            <th style="padding: 12px; border-bottom: 2px solid var(--gray-200); color:var(--gray-600);">Status</th>
            <th style="padding: 12px; border-bottom: 2px solid var(--gray-200); color:var(--gray-600);">Action</th>
          </tr>
        </thead>
        <tbody>
          ${data.tickets.map(t => {
             const isOpen = t.status === "Open";
             const statusBadge = isOpen ? '<span class="badge-danger">Open</span>' : '<span class="badge-safe">Closed</span>';
             const btn = isOpen ? `<button class="btn btn-primary" style="padding: 4px 8px; font-size: 0.8rem;" onclick="closeTicket(${t.id})">Mark Resolved</button>` : `<span style="color:var(--gray-500); font-size: 0.85rem;"><i class="ri-check-double-line"></i> Resolved</span>`;
             return `
            <tr style="border-bottom: 1px solid var(--gray-200);">
              <td style="padding: 12px; vertical-align: top;">
                <strong style="color:var(--blue);">${t.student_name}</strong><br>
                <span style="font-size: 0.8rem; color:var(--gray-500);">${t.student_roll}</span>
              </td>
              <td style="padding: 12px; vertical-align: top; max-width: 300px;">
                <strong style="color:var(--gray-900);">${t.subject}</strong><br>
                <p style="font-size: 0.85rem; color:var(--gray-600); margin: 5px 0 0;">${t.message}</p>
                <span style="font-size: 0.75rem; color:var(--gray-400);"><i class="ri-time-line"></i> ${t.created_at}</span>
                </td>
                <td style="padding: 12px; vertical-align: top;">
                  ${statusBadge}
                </td>
                <td style="padding: 12px; vertical-align: top;">
                  ${btn}
                </td>
              </tr>
            `;
          }).join("")}
        </tbody>
      </table>
    </div>`;
  } catch (e) {
    el.innerHTML = `<p style="color:var(--red);">Failed to load tickets.</p>`;
  }
}

async function closeTicket(id) {
  try {
    const res = await fetch(`/teacher/tickets/${id}/close`, { method: "POST" });
    if (res.ok) {
      loadAdminTickets();
    } else {
      alert("Failed to close ticket");
    }
  } catch (e) {
    alert("Server error");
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
// ── ASSIGNMENTS ──────────────────────────
async function postAssignment() {
  const title = document.getElementById("assign-title").value.trim();
  const description = document.getElementById("assign-desc").value.trim();
  const due_date = document.getElementById("assign-due").value;
  const fileInput = document.getElementById("assign-file");
  const msgEl = document.getElementById("assign-msg");

  if (!title || !description || !due_date) {
    msgEl.textContent = "Please fill in all fields.";
    msgEl.className = "msg-box error";
    return;
  }

  const formData = new FormData();
  formData.append("title", title);
  formData.append("description", description);
  formData.append("due_date", due_date);
  
  if (fileInput.files.length > 0) {
    formData.append("assign_file", fileInput.files[0]);
  }

  try {
    const res = await fetch("/teacher/assignments", {
      method: "POST",
      body: formData // Content-Type is inferred automatically for FormData
    });
    const data = await res.json();
    if (res.ok) {
      msgEl.textContent = "✅ " + data.message;
      msgEl.className = "msg-box success";
      document.getElementById("assign-title").value = "";
      document.getElementById("assign-desc").value = "";
      document.getElementById("assign-due").value = "";
      fileInput.value = "";
    } else {
      msgEl.textContent = "❌ " + data.error;
      msgEl.className = "msg-box error";
    }
  } catch (e) {
    msgEl.textContent = "Server error. Please try again.";
    msgEl.className = "msg-box error";
  }
}

// ── EXAM RESULTS ────────────────────────
async function loadExamStudentSelect() {
  try {
    const res = await fetch("/teacher/students");
    const data = await res.json();
    const sel = document.getElementById("exam-student");
    sel.innerHTML = `<option value="">Select student...</option>` +
      data.students.map(s => `<option value="${s.id}">${s.name} (${s.roll})</option>`).join("");
  } catch (e) {
    console.error("Could not load student list for exam form.");
  }
}

async function saveExamMarks() {
  const student_id = parseInt(document.getElementById("exam-student").value);
  const subject = document.getElementById("exam-subject").value.trim();
  const mse_marks = parseFloat(document.getElementById("exam-mse").value) || 0;
  const msgEl = document.getElementById("exam-msg");

  if (!student_id || !subject) {
    msgEl.textContent = "Student and Subject are required.";
    msgEl.className = "msg-box error";
    return;
  }

  try {
    const res = await fetch("/teacher/exams", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ student_id, subject, mse_marks })
    });
    const data = await res.json();
    if (res.ok) {
      msgEl.textContent = "✅ " + data.message;
      msgEl.className = "msg-box success";
      // document.getElementById("exam-subject").value = "";
    } else {
      msgEl.textContent = "❌ " + data.error;
      msgEl.className = "msg-box error";
    }
  } catch (e) {
    msgEl.textContent = "Server error. Please try again.";
    msgEl.className = "msg-box error";
  }
}
// ── NOTIFICATIONS ─────────────────────────
async function loadNotifications() {
  const el = document.getElementById("all-notifications");
  try {
    const res = await fetch("/teacher/notifications");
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

// ── SETTINGS / PROFILE ────────────────────
async function loadProfile() {
  try {
    const res = await fetch("/teacher/profile");
    if (res.ok) {
      const data = await res.json();
      document.getElementById("set-name").value = data.teacher.name || "";
      document.getElementById("set-id").value = data.teacher.teacher_id || "";
      document.getElementById("set-subject").value = data.teacher.subject || "";
    }
  } catch (e) {
    console.error("Failed to load profile:", e);
  }
}

async function updateProfile() {
  const name = document.getElementById("set-name").value.trim();
  const subject = document.getElementById("set-subject").value.trim();
  const res_el = document.getElementById("set-msg");
  res_el.style.display = "block";
  res_el.className = "msg-box";

  if (!name || !subject) {
    res_el.textContent = "Name and Primary Subject are required.";
    res_el.className = "msg-box error";
    return;
  }

  try {
    const res = await fetch("/teacher/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, subject })
    });
    const data = await res.json();
    if (res.ok) {
      res_el.textContent = "✅ " + data.message;
      res_el.className = "msg-box success";
      // Update topbar names
      document.getElementById("teacher-name").textContent = data.name;
      document.getElementById("user-name-top").textContent = data.name;
    } else {
      res_el.textContent = "❌ " + data.error;
      res_el.className = "msg-box error";
    }
  } catch (e) {
    res_el.textContent = "Server error. Please try again.";
    res_el.className = "msg-box error";
  }
}

// ── INIT ─────────────────────────────────
window.addEventListener("DOMContentLoaded", loadDashboard);
