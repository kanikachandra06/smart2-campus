// ── Student Dashboard JS ──────────────────

// ── UI HELPERS ───────────────────────────
function showSection(name) {
  document.querySelectorAll(".section").forEach(s => s.classList.remove("active"));
  document.querySelectorAll(".nav-item").forEach(n => n.classList.remove("active"));
  document.getElementById(`sec-${name}`).classList.add("active");
  document.querySelector(`[data-section="${name}"]`).classList.add("active");
  document.getElementById("page-title").textContent =
    name.charAt(0).toUpperCase() + name.slice(1);

  // Load data on first visit
  if (name === "attendance" && !window._attLoaded) { loadAttendance(); window._attLoaded = true; }
  if (name === "timetable" && !window._ttLoaded) { loadTimetable(); window._ttLoaded = true; }
  if (name === "fees" && !window._feesLoaded) { loadFees(); window._feesLoaded = true; }
  if (name === "notifications" && !window._notifsLoaded) { loadNotifications(); window._notifsLoaded = true; }
  if (name === "navigation" && !window._navLoaded) { loadNavigation(); window._navLoaded = true; }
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
      </div>`;
  } catch (e) {
    el.innerHTML = `<p style="color:var(--red);">Failed to load fee details.</p>`;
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

// ── INIT ─────────────────────────────────
window.addEventListener("DOMContentLoaded", loadDashboard);
