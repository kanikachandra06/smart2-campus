from flask import Flask, request, jsonify, session, redirect, url_for, render_template
from database import init_db, get_db, migrate_db
from werkzeug.security import check_password_hash
from werkzeug.utils import secure_filename
import os
from datetime import datetime
import functools

app = Flask(__name__)
app.secret_key = "smartcampus_secret_key_2024"

UPLOAD_FOLDER = os.path.join(app.root_path, 'static', 'uploads', 'assignments')
SUBMISSION_FOLDER = os.path.join(app.root_path, 'static', 'uploads', 'submissions')
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
os.makedirs(SUBMISSION_FOLDER, exist_ok=True)
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
app.config['SUBMISSION_FOLDER'] = SUBMISSION_FOLDER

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

@app.route("/student/fee_slip")
@login_required(role="student")
def student_fee_slip():
    amount = request.args.get("amount", "0")
    date_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    db = get_db()
    student = db.execute("SELECT * FROM students WHERE id=?", (session["user_id"],)).fetchone()
    fee = db.execute("SELECT * FROM fees WHERE student_id=?", (session["user_id"],)).fetchone()
    
    return render_template(
        "fee_slip.html",
        student=student,
        fee=fee,
        amount_paid=amount,
        date=date_str
    )

@app.route("/student/pay_fee", methods=["POST"])
@login_required(role="student")
def pay_fee():
    db = get_db()
    data = request.get_json()
    amount = float(data.get("amount", 0))

    if amount <= 0:
        return jsonify({"error": "Invalid amount"}), 400

    fee = db.execute("SELECT * FROM fees WHERE student_id=?", (session["user_id"],)).fetchone()
    if not fee:
        return jsonify({"error": "Fee record not found."}), 404

    pending = fee["total_fee"] - fee["paid_fee"]
    if amount > pending:
        amount = pending

    new_paid = fee["paid_fee"] + amount
    db.execute("UPDATE fees SET paid_fee=? WHERE student_id=?", (new_paid, session["user_id"]))
    db.commit()

    return jsonify({"success": True, "message": f"Successfully paid ₹{amount:,.2f}"}), 200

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
            
        # Try reverse route
        rev_row = db.execute(
            "SELECT * FROM navigation WHERE LOWER(from_location)=LOWER(?) AND LOWER(to_location)=LOWER(?)",
            (to_loc, from_loc)
        ).fetchone()
        
        if rev_row:
            # Reverse the steps
            rev_dict = dict(rev_row)
            steps = rev_dict.get('steps', '')
            rev_steps = "|".join(reversed(steps.split('|')))
            rev_dict['steps'] = rev_steps
            rev_dict['from_location'] = from_loc
            rev_dict['to_location'] = to_loc
            return jsonify({"route": rev_dict}), 200
            
        return jsonify({"error": "Route not found. Try different locations."}), 404
    # Return all locations list
    rows = db.execute("SELECT DISTINCT from_location FROM navigation UNION SELECT DISTINCT to_location FROM navigation").fetchall()
    locations = list(set([r[0] for r in rows]))
    return jsonify({"locations": locations}), 200

@app.route("/student/settings", methods=["GET", "PUT"])
@login_required(role="student")
def student_settings():
    db = get_db()
    if request.method == "GET":
        student = db.execute("SELECT name, roll FROM students WHERE id=?", (session["user_id"],)).fetchone()
        return jsonify({"student": dict(student)}), 200

    if request.method == "PUT":
        data = request.get_json()
        new_password = data.get("password", "").strip()
        
        if not new_password:
            return jsonify({"error": "Password cannot be empty"}), 400
            
        from werkzeug.security import generate_password_hash
        hashed_pwd = generate_password_hash(new_password)
        
        db.execute("UPDATE students SET password=? WHERE id=?", (hashed_pwd, session["user_id"]))
        db.commit()
        return jsonify({"message": "Password updated successfully"}), 200

@app.route("/student/assignments")
@login_required(role="student")
def get_student_assignments():
    db = get_db()
    student_id = session["user_id"]
    
    # Get all assignments and left join with current student's submissions
    query = """
        SELECT a.*, s.id as submission_id, s.file_path as submission_file, s.submitted_on 
        FROM assignments a
        LEFT JOIN assignment_submissions s 
        ON a.id = s.assignment_id AND s.student_id = ?
        ORDER BY a.due_date ASC
    """
    rows = db.execute(query, (student_id,)).fetchall()
    return jsonify({"assignments": [dict(r) for r in rows]}), 200

@app.route("/student/assignments/<int:assignment_id>/submit", methods=["POST"])
@login_required(role="student")
def submit_assignment(assignment_id):
    db = get_db()
    student_id = session["user_id"]
    
    if 'submission_file' not in request.files:
        return jsonify({"error": "No file uploaded"}), 400
        
    file = request.files['submission_file']
    if file.filename == '':
        return jsonify({"error": "No file selected"}), 400
        
    filename = secure_filename(file.filename)
    save_name = f"student_{student_id}_assign_{assignment_id}_{datetime.now().strftime('%Y%m%d%H%M%S')}_{filename}"
    file.save(os.path.join(app.config['SUBMISSION_FOLDER'], save_name))
    file_path = f"uploads/submissions/{save_name}"
    submitted_on = datetime.now().strftime("%Y-%m-%d %H:%M")
    
    # Check if already submitted
    existing = db.execute("SELECT id FROM assignment_submissions WHERE assignment_id=? AND student_id=?", (assignment_id, student_id)).fetchone()
    if existing:
        db.execute(
            "UPDATE assignment_submissions SET file_path=?, submitted_on=? WHERE id=?", 
            (file_path, submitted_on, existing['id'])
        )
    else:
        db.execute(
            "INSERT INTO assignment_submissions (assignment_id, student_id, file_path, submitted_on) VALUES (?,?,?,?)", 
            (assignment_id, student_id, file_path, submitted_on)
        )
    db.commit()
    
    return jsonify({"message": "Assignment submitted successfully"}), 201

@app.route("/student/exams")
@login_required(role="student")
def get_student_exams():
    db = get_db()
    rows = db.execute("SELECT * FROM exam_results WHERE student_id=?", (session["user_id"],)).fetchall()
    return jsonify({"exams": [dict(r) for r in rows]}), 200

@app.route("/student/tickets", methods=["GET", "POST"])
@login_required(role="student")
def student_tickets():
    db = get_db()
    student_id = session["user_id"]
    
    if request.method == "GET":
        rows = db.execute("SELECT * FROM support_tickets WHERE student_id=? ORDER BY created_at DESC", (student_id,)).fetchall()
        return jsonify({"tickets": [dict(r) for r in rows]}), 200
        
    if request.method == "POST":
        data = request.get_json()
        subject = data.get("subject", "").strip()
        message = data.get("message", "").strip()
        
        if not subject or not message:
            return jsonify({"error": "Subject and message are required"}), 400
            
        created_at = datetime.now().strftime("%Y-%m-%d %H:%M")
        db.execute(
            "INSERT INTO support_tickets (student_id, subject, message, created_at) VALUES (?,?,?,?)",
            (student_id, subject, message, created_at)
        )
        db.commit()
        return jsonify({"message": "Ticket raised successfully"}), 201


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

@app.route("/teacher/student/<int:student_id>", methods=["DELETE"])
@login_required(role="teacher")
def delete_student(student_id):
    db = get_db()
    student = db.execute("SELECT * FROM students WHERE id=?", (student_id,)).fetchone()
    if not student:
        return jsonify({"error": "Student not found"}), 404

    # Remvoe foreign key constraints
    db.execute("DELETE FROM attendance WHERE student_id=?", (student_id,))
    db.execute("DELETE FROM fees WHERE student_id=?", (student_id,))
    db.execute("DELETE FROM students WHERE id=?", (student_id,))
    db.commit()

    return jsonify({"message": f"Student {student['name']} deleted successfully"}), 200

@app.route("/teacher/add_student", methods=["POST"])
@login_required(role="teacher")
def add_student():
    data = request.get_json()
    name = data.get("name", "").strip()
    roll = data.get("roll", "").strip()
    password = data.get("password", "").strip()
    branch = data.get("branch", "").strip()
    semester = data.get("semester")

    if not all([name, roll, password, branch, semester]):
        return jsonify({"error": "All fields are required"}), 400

    db = get_db()
    existing = db.execute("SELECT * FROM students WHERE roll=?", (roll,)).fetchone()
    if existing:
        return jsonify({"error": "Roll number already exists"}), 409

    from werkzeug.security import generate_password_hash
    hashed_pwd = generate_password_hash(password)
    
    db.execute(
        "INSERT INTO students (name, roll, password, branch, semester) VALUES (?, ?, ?, ?, ?)",
        (name, roll, hashed_pwd, branch, semester)
    )
    
    # Optional: also add a fees record
    new_student = db.execute("SELECT id FROM students WHERE roll=?", (roll,)).fetchone()
    if new_student:
        db.execute("INSERT INTO fees (student_id, total_fee, paid_fee) VALUES (?, ?, ?)", (new_student["id"], 85000, 0))
        
    db.commit()
    return jsonify({"message": "Student added successfully"}), 201


@app.route("/teacher/fees/<int:student_id>", methods=["GET"])
@login_required(role="teacher")
def get_student_fees(student_id):
    db = get_db()
    fee = db.execute("SELECT * FROM fees WHERE student_id=?", (student_id,)).fetchone()
    if not fee:
        return jsonify({"error": "Fee record not found"}), 404
    return jsonify({"fee": dict(fee)}), 200

@app.route("/teacher/fees", methods=["POST"])
@login_required(role="teacher")
def update_student_fees():
    data = request.get_json()
    student_id = data.get("student_id")
    total_fee = data.get("total_fee")
    paid_fee = data.get("paid_fee")

    if not all([student_id, total_fee is not None, paid_fee is not None]):
        return jsonify({"error": "All fields are required"}), 400
        
    if float(paid_fee) > float(total_fee):
        return jsonify({"error": "Paid amount cannot exceed total fee."}), 400

    db = get_db()
    existing = db.execute("SELECT * FROM fees WHERE student_id=?", (student_id,)).fetchone()
    
    if existing:
        db.execute(
            "UPDATE fees SET total_fee=?, paid_fee=? WHERE student_id=?",
            (float(total_fee), float(paid_fee), student_id)
        )
    else:
        db.execute(
            "INSERT INTO fees (student_id, total_fee, paid_fee) VALUES (?, ?, ?)",
            (student_id, float(total_fee), float(paid_fee))
        )
    db.commit()
    return jsonify({"message": "Fee record updated successfully"}), 200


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

@app.route("/teacher/notifications", methods=["GET"])
@login_required(role="teacher")
def get_teacher_notifications():
    db = get_db()
    rows = db.execute("SELECT * FROM notifications ORDER BY date DESC").fetchall()
    return jsonify({"notifications": [dict(r) for r in rows]}), 200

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

@app.route("/teacher/assignments", methods=["GET", "POST"])
@login_required(role="teacher")
def teacher_assignments():
    db = get_db()
    if request.method == "GET":
        rows = db.execute("SELECT * FROM assignments ORDER BY due_date ASC").fetchall()
        return jsonify({"assignments": [dict(r) for r in rows]}), 200
        
    if request.method == "POST":
        # Handle form-data (for file uploads) or JSON seamlessly
        title = request.form.get("title", "").strip() if request.form else request.json.get("title", "").strip()
        description = request.form.get("description", "").strip() if request.form else request.json.get("description", "").strip()
        due_date = request.form.get("due_date", "").strip() if request.form else request.json.get("due_date", "").strip()
        
        if not title or not due_date:
            return jsonify({"error": "Title and Due Date are required"}), 400
            
        file_path = None
        if 'assign_file' in request.files:
            file = request.files['assign_file']
            if file and file.filename != '':
                filename = secure_filename(file.filename)
                # Ensure unique filename
                save_name = f"{datetime.now().strftime('%Y%m%d%H%M%S')}_{filename}"
                file.save(os.path.join(app.config['UPLOAD_FOLDER'], save_name))
                file_path = f"uploads/assignments/{save_name}"
        
        posted_on = datetime.now().strftime("%Y-%m-%d %H:%M")
        db.execute(
            "INSERT INTO assignments (title, description, due_date, posted_on, file_path) VALUES (?,?,?,?,?)",
            (title, description, due_date, posted_on, file_path)
        )
        db.commit()
        return jsonify({"message": "Assignment posted successfully"}), 201

@app.route("/teacher/exams", methods=["POST", "PUT"])
@login_required(role="teacher")
def teacher_exams():
    data = request.get_json()
    student_id = data.get("student_id")
    subject = data.get("subject", "").strip()
    mse_marks = data.get("mse_marks", 0)

    if not student_id or not subject:
        return jsonify({"error": "Student and Subject are required"}), 400

    db = get_db()
    existing = db.execute("SELECT * FROM exam_results WHERE student_id=? AND subject=?", (student_id, subject)).fetchone()

    if existing:
        db.execute(
            "UPDATE exam_results SET mse_marks=? WHERE student_id=? AND subject=?",
            (mse_marks, student_id, subject)
        )
        msg = "Exam results updated successfully."
    else:
        db.execute(
            "INSERT INTO exam_results (student_id, subject, mse_marks) VALUES (?,?,?)",
            (student_id, subject, mse_marks)
        )
        msg = "Exam results added successfully."
        
    db.commit()
    return jsonify({"message": msg}), 200

@app.route("/teacher/profile", methods=["GET", "PUT"])
@login_required(role="teacher")
def teacher_profile():
    db = get_db()
    if request.method == "GET":
        teacher = db.execute("SELECT name, teacher_id, subject FROM teachers WHERE id=?", (session["user_id"],)).fetchone()
        return jsonify({"teacher": dict(teacher)}), 200

    if request.method == "PUT":
        data = request.get_json()
        new_name = data.get("name", "").strip()
        new_subject = data.get("subject", "").strip()
        if not new_name or not new_subject:
            return jsonify({"error": "Name and subject are required."}), 400
        
        db.execute("UPDATE teachers SET name=?, subject=? WHERE id=?", (new_name, new_subject, session["user_id"]))
        db.commit()
        session["name"] = new_name
        return jsonify({"message": "Profile updated successfully.", "name": new_name}), 200

# ─────────────────────────────────────────
#  START APP
# ─────────────────────────────────────────

@app.route("/teacher/tickets")
@login_required(role="teacher")
def teacher_tickets():
    db = get_db()
    query = """
        SELECT t.*, s.name as student_name, s.roll as student_roll
        FROM support_tickets t
        JOIN students s ON t.student_id = s.id
        ORDER BY CASE WHEN status='Open' THEN 0 ELSE 1 END, created_at DESC
    """
    rows = db.execute(query).fetchall()
    return jsonify({"tickets": [dict(r) for r in rows]}), 200

@app.route("/teacher/tickets/<int:ticket_id>/close", methods=["POST"])
@login_required(role="teacher")
def teacher_close_ticket(ticket_id):
    db = get_db()
    db.execute("UPDATE support_tickets SET status='Closed' WHERE id=?", (ticket_id,))
    db.commit()
    return jsonify({"message": "Ticket closed successfully"}), 200

if __name__ == "__main__":
    init_db()
    migrate_db()
    print("\n✅ SmartCampus Server Running!")
    print("🌐 Open: http://127.0.0.1:5000\n")
    app.run(debug=True, port=5000)
