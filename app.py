from flask import Flask, request, jsonify, session, redirect, url_for, render_template
from database import init_db, get_db, migrate_db
from werkzeug.security import check_password_hash
from datetime import datetime
import functools

app = Flask(__name__)
app.secret_key = "smartcampus_secret_key_2024"

# ─────────────────────────────────────────
#  DECORATORS (Role Guards)
# ─────────────────────────────────────────

def login_required(role=None):
    def decorator(f):
        @functools.wraps(f)
        def decorated(*args, **kwargs):
            if "user_id" not in session:
                return jsonify({"error": "Unauthorized. Please login."}), 401
            if role and session.get("role") != role:
                return jsonify({"error": f"Access denied. {role.capitalize()} only."}), 403
            return f(*args, **kwargs)
        return decorated
    return decorator

# ─────────────────────────────────────────
#  PAGE ROUTES (Serve HTML)
# ─────────────────────────────────────────

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/student/dashboard-page")
def student_dashboard_page():
    if session.get("role") != "student":
        return redirect("/")
    return render_template("student_dashboard.html")

@app.route("/teacher/dashboard-page")
def teacher_dashboard_page():
    if session.get("role") != "teacher":
        return redirect("/")
    return render_template("teacher_dashboard.html")

# ─────────────────────────────────────────
#  AUTH ROUTES
# ─────────────────────────────────────────

@app.route("/login/student", methods=["POST"])
def login_student():
    data = request.get_json()
    roll = data.get("roll", "").strip()
    password = data.get("password", "").strip()

    if not roll or not password:
        return jsonify({"error": "Roll Number and Password are required."}), 400

    db = get_db()
    student = db.execute(
        "SELECT * FROM students WHERE roll=?", (roll,)
    ).fetchone()

    if not student or not check_password_hash(student["password"], password):
        return jsonify({"error": "Invalid roll number or password."}), 401

    session["user_id"] = student["id"]
    session["role"] = "student"
    session["name"] = student["name"]
    return jsonify({"message": "Login successful", "redirect": "/student/dashboard-page", "name": student["name"]}), 200

@app.route("/login/teacher", methods=["POST"])
def login_teacher():
    data = request.get_json()
    name = data.get("name", "").strip()
    teacher_id = data.get("teacher_id", "").strip()

    if not name or not teacher_id:
        return jsonify({"error": "Name and Teacher ID are required."}), 400

    db = get_db()
    teacher = db.execute(
        "SELECT * FROM teachers WHERE LOWER(name)=LOWER(?) AND teacher_id=?", (name, teacher_id)
    ).fetchone()

    if not teacher:
        return jsonify({"error": "Invalid credentials. Check name or teacher ID."}), 401

    session["user_id"] = teacher["id"]
    session["role"] = "teacher"
    session["name"] = teacher["name"]
    return jsonify({"message": "Login successful", "redirect": "/teacher/dashboard-page", "name": teacher["name"]}), 200

@app.route("/logout")
def logout():
    session.clear()
    return jsonify({"message": "Logged out successfully"}), 200

@app.route("/session-info")
def session_info():
    if "user_id" in session:
        return jsonify({"logged_in": True, "role": session["role"], "name": session["name"]}), 200
    return jsonify({"logged_in": False}), 200

# ─────────────────────────────────────────
#  STUDENT ROUTES
# ─────────────────────────────────────────

@app.route("/student/dashboard")
@login_required(role="student")
def student_dashboard():
    db = get_db()
    student = db.execute("SELECT * FROM students WHERE id=?", (session["user_id"],)).fetchone()
    notifications = db.execute("SELECT * FROM notifications ORDER BY date DESC LIMIT 3").fetchall()
    attendance = db.execute("SELECT * FROM attendance WHERE student_id=?", (session["user_id"],)).fetchall()

    total_subjects = len(attendance)
    avg_attendance = 0
    if total_subjects > 0:
        avg_attendance = round(
            sum((a["attended_classes"] / a["total_classes"] * 100) for a in attendance if a["total_classes"] > 0) / total_subjects, 1
        )

    return jsonify({
        "student": dict(student),
        "avg_attendance": avg_attendance,
        "total_subjects": total_subjects,
        "recent_notifications": [dict(n) for n in notifications]
    }), 200

@app.route("/student/attendance")
@login_required(role="student")
def student_attendance():
    db = get_db()
    rows = db.execute("SELECT * FROM attendance WHERE student_id=?", (session["user_id"],)).fetchall()
    result = []
    for r in rows:
        pct = round(r["attended_classes"] / r["total_classes"] * 100, 1) if r["total_classes"] > 0 else 0
        result.append({
            "subject": r["subject"],
            "total_classes": r["total_classes"],
            "attended_classes": r["attended_classes"],
            "percentage": pct,
            "status": "Safe" if pct >= 75 else ("Warning" if pct >= 60 else "Danger")
        })
    return jsonify({"attendance": result}), 200

@app.route("/student/timetable")
@login_required(role="student")
def student_timetable():
    db = get_db()
    today = datetime.now().strftime("%A")
    rows = db.execute("SELECT * FROM timetable ORDER BY day, time_slot").fetchall()
    days = {}
    for r in rows:
        days.setdefault(r["day"], []).append(dict(r))
    return jsonify({"timetable": days, "today": today}), 200

@app.route("/student/fees")
@login_required(role="student")
def student_fees():
    db = get_db()
    fee = db.execute("SELECT * FROM fees WHERE student_id=?", (session["user_id"],)).fetchone()
    if not fee:
        return jsonify({"error": "Fee record not found."}), 404
    pending = fee["total_fee"] - fee["paid_fee"]
    return jsonify({
        "total_fee": fee["total_fee"],
        "paid_fee": fee["paid_fee"],
        "pending_fee": pending,
        "status": "Cleared" if pending == 0 else ("Partial" if fee["paid_fee"] > 0 else "Unpaid")
    }), 200

@app.route("/student/notifications")
@login_required(role="student")
def student_notifications():
    db = get_db()
    rows = db.execute("SELECT * FROM notifications ORDER BY date DESC").fetchall()
    return jsonify({"notifications": [dict(r) for r in rows]}), 200

@app.route("/student/navigation")
@login_required(role="student")
def student_navigation():
    from_loc = request.args.get("from", "")
    to_loc = request.args.get("to", "")
    db = get_db()
    if from_loc and to_loc:
        row = db.execute(
            "SELECT * FROM navigation WHERE LOWER(from_location)=LOWER(?) AND LOWER(to_location)=LOWER(?)",
            (from_loc, to_loc)
        ).fetchone()
        if row:
            return jsonify({"route": dict(row)}), 200
        return jsonify({"error": "Route not found. Try different locations."}), 404
    # Return all locations list
    rows = db.execute("SELECT DISTINCT from_location FROM navigation UNION SELECT DISTINCT to_location FROM navigation").fetchall()
    locations = list(set([r[0] for r in rows]))
    return jsonify({"locations": locations}), 200

# ─────────────────────────────────────────
#  TEACHER ROUTES
# ─────────────────────────────────────────

@app.route("/teacher/dashboard")
@login_required(role="teacher")
def teacher_dashboard():
    db = get_db()
    teacher = db.execute("SELECT * FROM teachers WHERE id=?", (session["user_id"],)).fetchone()
    total_students = db.execute("SELECT COUNT(*) as cnt FROM students").fetchone()["cnt"]
    total_notifications = db.execute("SELECT COUNT(*) as cnt FROM notifications").fetchone()["cnt"]
    recent_notifications = db.execute("SELECT * FROM notifications ORDER BY date DESC LIMIT 3").fetchall()
    return jsonify({
        "teacher": dict(teacher),
        "total_students": total_students,
        "total_notifications": total_notifications,
        "recent_notifications": [dict(n) for n in recent_notifications]
    }), 200

@app.route("/teacher/students")
@login_required(role="teacher")
def teacher_students():
    db = get_db()
    rows = db.execute("SELECT * FROM students ORDER BY branch, semester, name").fetchall()
    return jsonify({"students": [dict(r) for r in rows]}), 200

@app.route("/teacher/attendance", methods=["POST"])
@login_required(role="teacher")
def add_attendance():
    data = request.get_json()
    student_id = data.get("student_id")
    subject = data.get("subject", "").strip()
    total = data.get("total_classes")
    attended = data.get("attended_classes")

    if not all([student_id, subject, total is not None, attended is not None]):
        return jsonify({"error": "All fields are required: student_id, subject, total_classes, attended_classes"}), 400
    if attended > total:
        return jsonify({"error": "Attended classes cannot exceed total classes."}), 400

    db = get_db()
    existing = db.execute(
        "SELECT * FROM attendance WHERE student_id=? AND subject=?", (student_id, subject)
    ).fetchone()

    if existing:
        return jsonify({"error": "Record exists. Use PUT to update."}), 409

    db.execute(
        "INSERT INTO attendance (student_id, subject, total_classes, attended_classes) VALUES (?,?,?,?)",
        (student_id, subject, total, attended)
    )
    db.commit()
    return jsonify({"message": "Attendance added successfully."}), 201

@app.route("/teacher/attendance", methods=["PUT"])
@login_required(role="teacher")
def update_attendance():
    data = request.get_json()
    student_id = data.get("student_id")
    subject = data.get("subject", "").strip()
    total = data.get("total_classes")
    attended = data.get("attended_classes")

    if not all([student_id, subject, total is not None, attended is not None]):
        return jsonify({"error": "All fields required."}), 400
    if attended > total:
        return jsonify({"error": "Attended cannot exceed total."}), 400

    db = get_db()
    result = db.execute(
        "UPDATE attendance SET total_classes=?, attended_classes=? WHERE student_id=? AND subject=?",
        (total, attended, student_id, subject)
    )
    db.commit()
    if result.rowcount == 0:
        return jsonify({"error": "Record not found. Use POST to add."}), 404
    return jsonify({"message": "Attendance updated successfully."}), 200

@app.route("/teacher/notifications", methods=["POST"])
@login_required(role="teacher")
def add_notification():
    data = request.get_json()
    title = data.get("title", "").strip()
    message = data.get("message", "").strip()

    if not title or not message:
        return jsonify({"error": "Title and message are required."}), 400

    db = get_db()
    db.execute(
        "INSERT INTO notifications (title, message, date) VALUES (?,?,?)",
        (title, message, datetime.now().strftime("%Y-%m-%d %H:%M"))
    )
    db.commit()
    return jsonify({"message": "Notification posted successfully."}), 201

@app.route("/teacher/timetable")
@login_required(role="teacher")
def teacher_timetable():
    db = get_db()
    rows = db.execute("SELECT * FROM timetable ORDER BY day, time_slot").fetchall()
    days = {}
    for r in rows:
        days.setdefault(r["day"], []).append(dict(r))
    return jsonify({"timetable": days}), 200

# ─────────────────────────────────────────
#  START APP
# ─────────────────────────────────────────

if __name__ == "__main__":
    init_db()
    migrate_db()
    print("\n✅ SmartCampus Server Running!")
    print("🌐 Open: http://127.0.0.1:5000\n")
    app.run(debug=True, port=5000)
