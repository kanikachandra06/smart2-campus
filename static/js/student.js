// ── Student Dashboard JS ──────────────────

// ── UI HELPERS ───────────────────────────
function showSection(name) {
  document.querySelectorAll(".section").forEach(s => s.classList.remove("active"));
  document.querySelectorAll(".nav-item").forEach(n => n.classList.remove("active"));
  document.getElementById(`sec-${name}`).classList.add("active");
  document.querySelector(`[data-section="${name}"]`).classList.add("active");
  
  const titleEl = document.getElementById("page-title");
  if (titleEl) titleEl.textContent = name.charAt(0).toUpperCase() + name.slice(1);

  // Load data on first visit
  if (name === "attendance" && !window._attLoaded) { loadAttendance(); window._attLoaded = true; }
  if (name === "assignments" && !window._assLoaded) { loadAssignments(); window._assLoaded = true; }
  if (name === "exams" && !window._exLoaded) { loadExams(); window._exLoaded = true; }
  if (name === "timetable" && !window._ttLoaded) { loadTimetable(); window._ttLoaded = true; }
  if (name === "fees" && !window._feesLoaded) { loadFees(); window._feesLoaded = true; }
  if (name === "support" && !window._suppLoaded) { loadTickets(); window._suppLoaded = true; }
  if (name === "notifications" && !window._notifsLoaded) { loadNotifications(); window._notifsLoaded = true; }
  if (name === "navigation" && !window._navLoaded) { loadNavigation(); window._navLoaded = true; }
  if (name === "settings" && !window._settingsLoaded) { loadStudentSettings(); window._settingsLoaded = true; }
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
    const res = await fetch("/student/dashboard");
    if (res.status === 401) { window.location.href = "/"; return; }
    const data = await res.json();

    document.getElementById("student-name").textContent = data.student.name;
    document.getElementById("user-name-top").textContent = data.student.name;
    document.getElementById("student-info").textContent =
      `${data.student.branch} | Semester ${data.student.semester} | Roll: ${data.student.roll}`;
    document.getElementById("dash-attendance").textContent = data.avg_attendance + "%";
    document.getElementById("dash-subjects").textContent = data.total_subjects;
    document.getElementById("dash-notif").textContent = data.recent_notifications.length;

    const list = document.getElementById("dash-notif-list");
    if (data.recent_notifications.length === 0) {
      list.innerHTML = `<p style="color:var(--gray-400);font-size:0.88rem;padding:0.5rem 0;">No notifications yet.</p>`;
    } else {
      list.innerHTML = data.recent_notifications.map(n => `
        <div class="notif-card" style="margin-bottom:0.6rem;">
          <div class="notif-title"><i class="ri-notification-3-line" style="margin-right: 5px;"></i>${n.title}</div>
          <div class="notif-date"><i class="ri-time-line" style="margin-right: 5px;"></i> ${n.date}</div>
        </div>`).join("");
    }
  } catch (e) {
    console.error("Dashboard load error:", e);
  }
}

// ── ATTENDANCE ───────────────────────────
async function loadAttendance() {
  const el = document.getElementById("attendance-content");
  try {
    const res = await fetch("/student/attendance");
    const data = await res.json();

    if (!data.attendance.length) {
      el.innerHTML = `<p style="color:var(--gray-400);">No attendance records found.</p>`;
      return;
    }

    el.innerHTML = `<div class="attendance-grid">${data.attendance.map(a => {
      const fillClass = a.status === "Safe" ? "fill-safe" : (a.status === "Warning" ? "fill-warning" : "fill-danger");
      const badgeClass = a.status === "Safe" ? "badge-safe" : (a.status === "Warning" ? "badge-warning" : "badge-danger");
      const pct = Math.min(a.percentage, 100);
      return `
        <div class="att-card">
          <div class="att-top">
            <div class="att-subject"><i class="ri-book-mark-line"></i> ${a.subject}</div>
            <span class="att-badge ${badgeClass}">${a.status}</span>
          </div>
          <div class="att-stats">
            <span><i class="ri-calendar-check-line"></i> ${a.attended_classes} / ${a.total_classes} classes</span>
          </div>
          <div style="display:flex;align-items:center;gap:1rem;">
            <div style="flex:1;">
              <div class="progress-bar"><div class="progress-fill ${fillClass}" style="width:${pct}%"></div></div>
            </div>
            <div class="att-pct">${a.percentage}%</div>
          </div>
        </div>`;
    }).join("")}</div>`;
  } catch (e) {
    el.innerHTML = `<p style="color:var(--red);">Failed to load attendance.</p>`;
  }
}

// ── ASSIGNMENTS ──────────────────────────
async function loadAssignments() {
  const el = document.getElementById("assignments-content");
  try {
    const res = await fetch("/student/assignments");
    const data = await res.json();

    if (!data.assignments.length) {
      el.innerHTML = `<p style="color:var(--gray-400);">No active assignments.</p>`;
      return;
    }

    el.innerHTML = `<div class="notif-list">${data.assignments.map(a => `
      <div class="notif-card" style="border-left: 4px solid ${a.submission_id ? 'var(--green)' : 'var(--blue)'};">
        <div class="notif-title" style="color:var(--primary);"><i class="ri-survey-line"></i> ${a.title}</div>
        <div class="notif-msg" style="margin:8px 0;">${a.description}</div>
        ${a.file_path ? `<div style="margin-bottom:10px;"><a href="/static/${a.file_path}" target="_blank" class="btn-primary" style="padding: 0.4rem 0.8rem; font-size:0.8rem; text-decoration:none;"><i class="ri-attachment-2"></i> Download Attachment</a></div>` : ''}
        <div class="notif-date" style="display:flex; justify-content:space-between; margin-bottom: 12px;">
           <span><i class="ri-calendar-event-line"></i> Posted: ${a.posted_on}</span>
           <span style="color:var(--red); font-weight:600;"><i class="ri-alarm-warning-line"></i> Due: ${a.due_date}</span>
        </div>
        
        <div class="submission-area" style="background: var(--gray-50); border: 1px solid var(--gray-200); padding: 10px; border-radius: 6px;">
          ${a.submission_id ? `
            <div style="color: var(--green); font-weight: 500; font-size: 0.85rem; margin-bottom: 5px;">
              <i class="ri-checkbox-circle-fill"></i> Submitted on: ${a.submitted_on}
            </div>
            <a href="/static/${a.submission_file}" target="_blank" style="color: var(--blue); font-size: 0.85rem; text-decoration: underline; font-weight: 500;">View My Submission</a>
          ` : `
            <form onsubmit="submitAssignment(event, ${a.id})" style="display:flex; align-items:center; gap:10px;">
              <input type="file" id="submit-file-${a.id}" required style="font-size: 0.8rem;" />
              <button type="submit" class="btn-primary" style="padding: 0.3rem 0.8rem; font-size: 0.8rem;">Submit Work</button>
            </form>
            <div id="submit-msg-${a.id}" style="font-size: 0.8rem; margin-top: 5px; display:none;"></div>
          `}
        </div>
      </div>`).join("")}</div>`;
  } catch (e) {
    el.innerHTML = `<p style="color:var(--red);">Failed to load assignments.</p>`;
  }
}

async function submitAssignment(e, id) {
  e.preventDefault();
  const fileInput = document.getElementById(`submit-file-${id}`);
  const msgEl = document.getElementById(`submit-msg-${id}`);
  
  if (!fileInput.files.length) return;

  const formData = new FormData();
  formData.append("submission_file", fileInput.files[0]);
  
  msgEl.style.display = "block";
  msgEl.textContent = "Uploading...";
  msgEl.style.color = "var(--gray-400)";

  try {
    const res = await fetch(`/student/assignments/${id}/submit`, {
      method: "POST",
      body: formData
    });
    const data = await res.json();
    if (res.ok) {
      msgEl.textContent = "✅ " + data.message;
      msgEl.style.color = "var(--green)";
      setTimeout(() => loadAssignments(), 1500); // refresh list
    } else {
      msgEl.textContent = "❌ " + data.error;
      msgEl.style.color = "var(--red)";
    }
  } catch (err) {
    msgEl.textContent = "Server error. Please try again.";
    msgEl.style.color = "var(--red)";
  }
}

// ── EXAMS ────────────────────────────────
async function loadExams() {
  const el = document.getElementById("exams-content");
  try {
    const res = await fetch("/student/exams");
    const data = await res.json();

    if (!data.exams.length) {
      el.innerHTML = `<p style="color:var(--gray-400);">No exam records found.</p>`;
      return;
    }

    el.innerHTML = `<div class="table-wrap">
      <table>
        <thead><tr><th>Subject</th><th>MSE Marks</th><th>Overall Status</th></tr></thead>
        <tbody>
          ${data.exams.map(e => {
            const total = e.mse_marks;
            // Assumption: MSE out of 20. Pass if >= 8
             const status = total >= 8 ? `<span class="badge-safe">Pass</span>` : `<span class="badge-danger">Fail</span>`;
             return `<tr>
              <td><strong>${e.subject}</strong></td>
              <td>${e.mse_marks} / 20</td>
              <td>${status}</td>
            </tr>`;
          }).join("")}
        </tbody>
      </table>
    </div>`;
  } catch (e) {
    el.innerHTML = `<p style="color:var(--red);">Failed to load exam results.</p>`;
  }
}

// ── TIMETABLE ────────────────────────────
let ttData = {};
let ttToday = "";
async function loadTimetable() {
  const el = document.getElementById("timetable-content");
  try {
    const res = await fetch("/student/timetable");
    const data = await res.json();
    ttData = data.timetable;
    ttToday = data.today;

    const days = ["Monday","Tuesday","Wednesday","Thursday","Friday"];
    const tabs = days.map(d => `
      <button class="day-tab ${d === ttToday ? "today" : ""} ${d === ttToday ? "active" : (d === days[0] && ttToday === "" ? "active" : "")}"
        onclick="showDay('${d}', this)">${d.slice(0,3)}</button>`).join("");

    const firstDay = ttToday && days.includes(ttToday) ? ttToday : days[0];
    el.innerHTML = `
      <div class="timetable-tabs">${tabs}</div>
      <div id="tt-slots">${renderSlots(firstDay)}</div>`;

    // Activate correct tab
    if (ttToday && days.includes(ttToday)) {
      document.querySelectorAll(".day-tab").forEach(t => t.classList.remove("active"));
      document.querySelectorAll(".day-tab").forEach(t => {
        if (t.textContent === ttToday.slice(0,3)) t.classList.add("active");
      });
    }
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

// ── FEES ─────────────────────────────────
async function loadFees() {
  const el = document.getElementById("fees-content");
  try {
    const res = await fetch("/student/fees");
    const data = await res.json();
    const pct = Math.round((data.paid_fee / data.total_fee) * 100);
    const statusClass = { Cleared: "status-cleared", Partial: "status-partial", Unpaid: "status-unpaid" }[data.status] || "status-partial";

    let paySection = "";
    if (data.pending_fee > 0) {
      paySection = `
        <div class="card" style="margin-top: 1.5rem;">
          <h3 style="margin-bottom: 1rem;"><i class="ri-secure-payment-line" style="margin-right: 8px;"></i>Make a Payment</h3>
          <div style="display: flex; gap: 10px; align-items: center;">
            <input type="number" id="pay-amount" class="form-control" placeholder="Enter amount to pay" max="${data.pending_fee}" style="max-width: 250px;">
            <button class="btn btn-primary" onclick="payFee()">Pay Now</button>
          </div>
          <p id="pay-msg" style="margin-top: 10px; font-weight: 500; font-size: 0.9rem;"></p>
        </div>
      `;
    }

    el.innerHTML = `
      <div class="fees-grid">
        <div class="fee-card fee-total">
          <div class="fee-amount">₹${data.total_fee.toLocaleString()}</div>
          <div class="fee-label">Total Fee</div>
        </div>
        <div class="fee-card fee-paid">
          <div class="fee-amount">₹${data.paid_fee.toLocaleString()}</div>
          <div class="fee-label">Paid Amount</div>
        </div>
        <div class="fee-card fee-pending">
          <div class="fee-amount">₹${data.pending_fee.toLocaleString()}</div>
          <div class="fee-label">Pending Amount</div>
        </div>
      </div>
      <div class="fee-status-bar card">
        <div class="fee-progress-label"><span>Payment Progress</span><span>${pct}% paid</span></div>
        <div class="fee-progress"><div class="fee-progress-fill" style="width:${pct}%"></div></div>
        <span class="fee-status-badge ${statusClass}">${data.status}</span>
      </div>
      ${paySection}
    `;
  } catch (e) {
    el.innerHTML = `<p style="color:var(--red);">Failed to load fee details.</p>`;
  }
}

async function loadTickets() {
  const el = document.getElementById("tickets-content");
  el.innerHTML = '<p style="color:var(--gray-400);">Loading tickets...</p>';
  try {
    const res = await fetch("/student/tickets");
    const data = await res.json();
    if (!data.tickets || !data.tickets.length) {
      el.innerHTML = `<p style="color:var(--gray-400);">No tickets raised yet.</p>`;
      return;
    }
    el.innerHTML = data.tickets.map(t => `
      <div style="background: var(--gray-50); padding: 12px; margin-bottom: 10px; border-radius: 8px; border: 1px solid var(--gray-200);">
        <div style="display:flex; justify-content:space-between; margin-bottom: 5px;">
          <strong style="color:var(--gray-900);">${t.subject}</strong>
          ${t.status === 'Open' ? '<span class="badge-danger">Open</span>' : '<span class="badge-safe">Closed</span>'}
        </div>
        <p style="font-size: 0.85rem; color:var(--gray-600); margin: 0 0 8px;">${t.message}</p>
        <span style="font-size: 0.75rem; color:var(--gray-400);"><i class="ri-time-line"></i> ${t.created_at}</span>
      </div>
    `).join("");
  } catch (e) {
    el.innerHTML = `<p style="color:var(--red);">Failed to load tickets.</p>`;
  }
}

async function submitTicket() {
  const subject = document.getElementById("ticket-subject").value.trim();
  const message = document.getElementById("ticket-message").value.trim();
  const msgEl = document.getElementById("ticket-msg");

  if (!subject || !message) {
    msgEl.textContent = "Please fill in all fields.";
    msgEl.className = "msg-box error";
    return;
  }
  
  try {
    const res = await fetch("/student/tickets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject, message })
    });
    const data = await res.json();
    if (res.ok) {
      msgEl.textContent = "✅ " + data.message;
      msgEl.className = "msg-box success";
      document.getElementById("ticket-subject").value = "";
      document.getElementById("ticket-message").value = "";
      loadTickets();
    } else {
      msgEl.textContent = "❌ " + data.error;
      msgEl.className = "msg-box error";
    }
  } catch (e) {
    msgEl.textContent = "Server error. Please try again.";
    msgEl.className = "msg-box error";
  }
}

async function payFee() {
  const amountInput = document.getElementById("pay-amount");
  const msgEl = document.getElementById("pay-msg");
  const amount = parseFloat(amountInput.value);

  if (!amount || amount <= 0) {
    msgEl.textContent = "Please enter a valid amount.";
    msgEl.style.color = "var(--red)";
    return;
  }

  msgEl.textContent = "Processing payment...";
  msgEl.style.color = "var(--text-color)";

  try {
    const res = await fetch("/student/pay_fee", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount })
    });
    const result = await res.json();
    
    if (res.ok) {
      msgEl.textContent = "✅ " + result.message;
      msgEl.style.color = "var(--green)";
      
      // Generate slip
      const slipUrl = `/student/fee_slip?amount=${amount}`;
      window.open(slipUrl, '_blank');
      
      setTimeout(() => loadFees(), 1500); // Reload fee panel after 1.5 seconds
    } else {
      msgEl.textContent = "❌ " + result.error;
      msgEl.style.color = "var(--red)";
    }
  } catch (e) {
    msgEl.textContent = "Payment failed (Network Error).";
    msgEl.style.color = "var(--red)";
  }
}

// ── NOTIFICATIONS ─────────────────────────
async function loadNotifications() {
  const el = document.getElementById("notifications-content");
  try {
    const res = await fetch("/student/notifications");
    const data = await res.json();
    if (!data.notifications.length) {
      el.innerHTML = `<p style="color:var(--gray-400);">No notifications yet.</p>`;
      return;
    }
    el.innerHTML = `<div class="notif-list">${data.notifications.map(n => `
      <div class="notif-card">
        <div class="notif-title"><i class="ri-notification-3-line"></i> ${n.title}</div>
        <div class="notif-msg">${n.message}</div>
        <div class="notif-date"><i class="ri-time-line"></i> ${n.date}</div>
      </div>`).join("")}</div>`;
  } catch (e) {
    el.innerHTML = `<p style="color:var(--red);">Failed to load notifications.</p>`;
  }
}

// ── NAVIGATION ───────────────────────────
async function loadNavigation() {
  try {
    const res = await fetch("/student/navigation");
    const data = await res.json();
    const locs = data.locations;
    ["nav-from","nav-to"].forEach(id => {
      const sel = document.getElementById(id);
      sel.innerHTML = `<option value="">Select location...</option>` +
        locs.map(l => `<option value="${l}">${l}</option>`).join("");
    });
  } catch (e) {
    console.error("Nav load error:", e);
  }
}

async function findRoute() {
  const from = document.getElementById("nav-from").value;
  const to = document.getElementById("nav-to").value;
  const el = document.getElementById("navigation-result");

  if (!from || !to) { el.innerHTML = `<div class="card" style="color:var(--orange);">Please select both locations.</div>`; return; }
  if (from === to) { el.innerHTML = `<div class="card" style="color:var(--orange);">You're already there! 😄</div>`; return; }

  try {
    const res = await fetch(`/student/navigation?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);
    const data = await res.json();
    if (!res.ok) {
      el.innerHTML = `<div class="card" style="color:var(--red);">⚠️ ${data.error}</div>`; return;
    }
    const steps = data.route.steps.split("|");
    el.innerHTML = `
      <div class="route-card card">
        <div class="route-header"><i class="ri-route-line"></i> Route: ${data.route.from_location} → ${data.route.to_location}</div>
        <div class="route-steps">
          ${steps.map((s, i) => `
            <div class="step-item">
              <div class="step-num">${i+1}</div>
              <div class="step-text">${s}</div>
            </div>`).join("")}
        </div>
      </div>`;
  } catch (e) {
    el.innerHTML = `<div class="card" style="color:var(--red);">Failed to fetch route.</div>`;
  }
}

// ── SETTINGS ─────────────────────────────
async function loadStudentSettings() {
  try {
    const res = await fetch("/student/settings");
    const data = await res.json();
    if (res.ok) {
      document.getElementById("set-name").value = data.student.name;
      document.getElementById("set-roll").value = data.student.roll;
    }
  } catch (e) {
    console.error("Failed to load settings:", e);
  }
}

async function saveStudentSettings() {
  const password = document.getElementById("set-password").value.trim();
  const msgEl = document.getElementById("set-msg");
  
  if (!password) {
    msgEl.textContent = "Please enter a new password.";
    msgEl.className = "msg-box error";
    return;
  }

  msgEl.textContent = "Updating...";
  msgEl.className = "msg-box";

  try {
    const res = await fetch("/student/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password })
    });
    const data = await res.json();
    if (res.ok) {
      msgEl.textContent = "✅ " + data.message;
      msgEl.className = "msg-box success";
      document.getElementById("set-password").value = "";
    } else {
      msgEl.textContent = "❌ " + data.error;
      msgEl.className = "msg-box error";
    }
  } catch (e) {
    msgEl.textContent = "Server error.";
    msgEl.className = "msg-box error";
  }
}

// ── INIT ─────────────────────────────────
window.addEventListener("DOMContentLoaded", loadDashboard);
