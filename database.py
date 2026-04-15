import sqlite3
from flask import g
from werkzeug.security import generate_password_hash
import os

DATABASE = "database.db"

def get_db():
    db = getattr(g, "_database", None)
    if db is None:
        db = g._database = sqlite3.connect(DATABASE)
        db.row_factory = sqlite3.Row
    return db

def init_db():
    if os.path.exists(DATABASE):
        print("📦 Database already exists. Skipping initialization.")
        return

    conn = sqlite3.connect(DATABASE)
    cursor = conn.cursor()

    # ── TABLES ──────────────────────────────
    cursor.executescript("""
        CREATE TABLE IF NOT EXISTS students (
            id       INTEGER PRIMARY KEY AUTOINCREMENT,
            name     TEXT NOT NULL,
            roll     TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL,
            branch   TEXT NOT NULL,
            semester INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS teachers (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            name       TEXT NOT NULL,
            teacher_id TEXT UNIQUE NOT NULL,
            subject    TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS attendance (
            id               INTEGER PRIMARY KEY AUTOINCREMENT,
            student_id       INTEGER NOT NULL,
            subject          TEXT NOT NULL,
            total_classes    INTEGER NOT NULL DEFAULT 0,
            attended_classes INTEGER NOT NULL DEFAULT 0,
            FOREIGN KEY (student_id) REFERENCES students(id)
        );

        CREATE TABLE IF NOT EXISTS timetable (
            id        INTEGER PRIMARY KEY AUTOINCREMENT,
            day       TEXT NOT NULL,
            time_slot TEXT NOT NULL,
            subject   TEXT NOT NULL,
            teacher   TEXT NOT NULL,
            room      TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS fees (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            student_id INTEGER UNIQUE NOT NULL,
            total_fee  REAL NOT NULL,
            paid_fee   REAL NOT NULL DEFAULT 0,
            FOREIGN KEY (student_id) REFERENCES students(id)
        );

        CREATE TABLE IF NOT EXISTS notifications (
            id      INTEGER PRIMARY KEY AUTOINCREMENT,
            title   TEXT NOT NULL,
            message TEXT NOT NULL,
            date    TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS navigation (
            id            INTEGER PRIMARY KEY AUTOINCREMENT,
            from_location TEXT NOT NULL,
            to_location   TEXT NOT NULL,
            steps         TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS assignments (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            title       TEXT NOT NULL,
            description TEXT NOT NULL,
            due_date    TEXT NOT NULL,
            posted_on   TEXT NOT NULL,
            file_path   TEXT
        );

        CREATE TABLE IF NOT EXISTS exam_results (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            student_id INTEGER NOT NULL,
            subject    TEXT NOT NULL,
            mse_marks  REAL DEFAULT 0,
            ese_marks  REAL DEFAULT 0,
            FOREIGN KEY (student_id) REFERENCES students(id)
        );

        CREATE TABLE IF NOT EXISTS support_tickets (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            student_id INTEGER NOT NULL,
            subject    TEXT NOT NULL,
            message    TEXT NOT NULL,
            status     TEXT DEFAULT 'Open',
            created_at TEXT NOT NULL,
            FOREIGN KEY (student_id) REFERENCES students(id)
        );
    """)

    # ── SAMPLE STUDENTS ─────────────────────
    # Default password = roll number (e.g. MCA2401)
    students = [
        ("Arjun Sharma",  "MCA2401", generate_password_hash("MCA2401"), "MCA", 1),
        ("Priya Patel",   "MCA2402", generate_password_hash("MCA2402"), "MCA", 1),
        ("Rahul Verma",   "MCA2403", generate_password_hash("MCA2403"), "MCA", 1),
        ("Sneha Gupta",   "MCA2404", generate_password_hash("MCA2404"), "MCA", 2),
        ("Vikram Singh",  "MCA2405", generate_password_hash("MCA2405"), "MCA", 2),
    ]
    cursor.executemany("INSERT INTO students (name,roll,password,branch,semester) VALUES (?,?,?,?,?)", students)

    # ── SAMPLE TEACHERS ─────────────────────
    teachers = [
        ("Prof. R.K. Sharma",  "TCH001", "Data Structures"),
        ("Prof. Meena Joshi",  "TCH002", "DBMS"),
        ("Prof. Amit Kumar",   "TCH003", "Python Programming"),
        ("Prof. Sunita Rao",   "TCH004", "Computer Networks"),
    ]
    cursor.executemany("INSERT INTO teachers (name,teacher_id,subject) VALUES (?,?,?)", teachers)

    # ── ATTENDANCE ──────────────────────────
    attendance_data = [
        # Arjun (id=1)
        (1, "Data Structures",       40, 36),
        (1, "DBMS",                  38, 25),
        (1, "Python Programming",    35, 34),
        (1, "Computer Networks",     36, 30),
        (1, "Software Engineering",  30, 22),
        # Priya (id=2)
        (2, "Data Structures",       40, 38),
        (2, "DBMS",                  38, 37),
        (2, "Python Programming",    35, 35),
        (2, "Computer Networks",     36, 34),
        (2, "Software Engineering",  30, 28),
        # Rahul (id=3)
        (3, "Data Structures",       40, 28),
        (3, "DBMS",                  38, 20),
        (3, "Python Programming",    35, 30),
        (3, "Computer Networks",     36, 22),
        (3, "Software Engineering",  30, 18),
    ]
    cursor.executemany(
        "INSERT INTO attendance (student_id,subject,total_classes,attended_classes) VALUES (?,?,?,?)",
        attendance_data
    )

    # ── TIMETABLE ───────────────────────────
    timetable = [
        ("Monday",    "09:00-10:00", "Data Structures",      "Prof. R.K. Sharma", "Room 101"),
        ("Monday",    "10:00-11:00", "DBMS",                 "Prof. Meena Joshi",  "Room 102"),
        ("Monday",    "11:15-12:15", "Python Programming",   "Prof. Amit Kumar",   "Lab 201"),
        ("Monday",    "12:15-13:15", "Computer Networks",    "Prof. Sunita Rao",   "Room 103"),
        ("Tuesday",   "09:00-10:00", "Software Engineering", "Prof. R.K. Sharma",  "Room 104"),
        ("Tuesday",   "10:00-11:00", "Python Programming",   "Prof. Amit Kumar",   "Lab 201"),
        ("Tuesday",   "11:15-12:15", "DBMS",                 "Prof. Meena Joshi",  "Room 102"),
        ("Tuesday",   "12:15-13:15", "Data Structures",      "Prof. R.K. Sharma",  "Room 101"),
        ("Wednesday", "09:00-10:00", "Computer Networks",    "Prof. Sunita Rao",   "Room 103"),
        ("Wednesday", "10:00-11:00", "DBMS Lab",             "Prof. Meena Joshi",  "Lab 202"),
        ("Wednesday", "11:15-12:15", "Data Structures",      "Prof. R.K. Sharma",  "Room 101"),
        ("Wednesday", "12:15-13:15", "Software Engineering", "Prof. R.K. Sharma",  "Room 104"),
        ("Thursday",  "09:00-10:00", "Python Programming",   "Prof. Amit Kumar",   "Lab 201"),
        ("Thursday",  "10:00-11:00", "Computer Networks",    "Prof. Sunita Rao",   "Room 103"),
        ("Thursday",  "11:15-12:15", "DBMS",                 "Prof. Meena Joshi",  "Room 102"),
        ("Thursday",  "12:15-13:15", "Data Structures",      "Prof. R.K. Sharma",  "Room 101"),
        ("Friday",    "09:00-10:00", "DBMS",                 "Prof. Meena Joshi",  "Room 102"),
        ("Friday",    "10:00-11:00", "Software Engineering", "Prof. R.K. Sharma",  "Room 104"),
        ("Friday",    "11:15-12:15", "Computer Networks",    "Prof. Sunita Rao",   "Room 103"),
        ("Friday",    "12:15-13:15", "Python Lab",           "Prof. Amit Kumar",   "Lab 201"),
    ]
    cursor.executemany(
        "INSERT INTO timetable (day,time_slot,subject,teacher,room) VALUES (?,?,?,?,?)",
        timetable
    )

    # ── FEES ────────────────────────────────
    fees = [
        (1, 85000, 85000),
        (2, 85000, 60000),
        (3, 85000, 42500),
        (4, 85000, 85000),
        (5, 85000, 0),
    ]
    cursor.executemany("INSERT INTO fees (student_id,total_fee,paid_fee) VALUES (?,?,?)", fees)

    # ── NOTIFICATIONS ───────────────────────
    notifications = [
        ("Mid-Term Exam Schedule Released",
         "Mid-term examinations will be held from 15th to 20th of this month. Check the notice board for detailed schedule.",
         "2024-03-10 09:00"),
        ("Holiday Notice – Holi Festival",
         "The college will remain closed on 25th March on account of Holi. Classes will resume on 26th March.",
         "2024-03-08 14:00"),
        ("Project Submission Deadline",
         "All MCA semester 1 students must submit their mini-project reports by 30th March to their respective mentors.",
         "2024-03-05 11:30"),
        ("Library Book Return Reminder",
         "Students who have borrowed books for more than 30 days must return them immediately to avoid fine.",
         "2024-03-03 10:00"),
        ("Guest Lecture on Cloud Computing",
         "A guest lecture by Mr. Rohit Bansal (AWS Solutions Architect) is scheduled on 18th March in Seminar Hall.",
         "2024-03-01 16:00"),
    ]
    cursor.executemany(
        "INSERT INTO notifications (title,message,date) VALUES (?,?,?)",
        notifications
    )

    # ── NAVIGATION ──────────────────────────
    nav_routes = [
        ("Main Gate",  "Room 101",    "Enter through Main Gate|Walk straight on the main path for 50m|Turn right at the Admin Block|Room 101 is on your left on Ground Floor"),
        ("Main Gate",  "Room 102",    "Enter through Main Gate|Walk straight on the main path for 50m|Turn right at the Admin Block|Room 102 is next to Room 101 on Ground Floor"),
        ("Main Gate",  "Lab 201",     "Enter through Main Gate|Walk straight for 80m|Take the staircase near the Library|Go to 2nd Floor|Lab 201 is straight ahead"),
        ("Main Gate",  "Lab 202",     "Enter through Main Gate|Walk straight for 80m|Take the staircase near the Library|Go to 2nd Floor|Lab 202 is next to Lab 201"),
        ("Main Gate",  "Canteen",     "Enter through Main Gate|Turn left immediately|Walk 30m along the boundary wall|Canteen is on your right"),
        ("Main Gate",  "Library",     "Enter through Main Gate|Walk straight for 60m|Library building is on your right with a Blue board"),
        ("Main Gate",  "Principal Office", "Enter through Main Gate|Walk straight for 20m|Enter Admin Block|Principal Office is Room 001 on Ground Floor"),
        ("Room 101",   "Lab 201",     "Exit Room 101|Turn right in corridor|Walk to end of Ground Floor corridor|Take staircase up to 2nd Floor|Lab 201 is first room on left"),
        ("Room 101",   "Canteen",     "Exit Room 101|Walk back towards Main Gate direction|Turn left before Admin Block|Canteen is 40m ahead"),
        ("Lab 201",    "Library",     "Exit Lab 201|Take staircase down to Ground Floor|Turn left at bottom of stairs|Library is 30m ahead on your right"),
        ("Canteen",    "Room 103",    "Exit Canteen|Walk towards main building|Enter through side entrance|Room 103 is second room on left"),
        ("Library",    "Seminar Hall","Exit Library|Turn right|Walk 40m|Seminar Hall is the large building with double doors on your left"),
    ]
    cursor.executemany(
        "INSERT INTO navigation (from_location,to_location,steps) VALUES (?,?,?)",
        nav_routes
    )

    conn.commit()
    conn.close()
    print("✅ Database initialized with sample data!")


def migrate_db():
    """Add new columns to existing database without losing data."""
    conn = sqlite3.connect(DATABASE)
    cursor = conn.cursor()

    # Check if 'password' column already exists in students
    cursor.execute("PRAGMA table_info(students)")
    columns = [row[1] for row in cursor.fetchall()]
    if "password" not in columns:
        cursor.execute("ALTER TABLE students ADD COLUMN password TEXT NOT NULL DEFAULT ''")
        # Set each student's default password to their roll number (hashed)
        rows = cursor.execute("SELECT id, roll FROM students").fetchall()
        for row in rows:
            hashed = generate_password_hash(row[1])
            cursor.execute("UPDATE students SET password=? WHERE id=?", (hashed, row[0]))
        conn.commit()
        print("✅ Migration: 'password' column added to students table.")

    # Create new tables for assignments and exam results if they don't exist
    cursor.executescript("""
        CREATE TABLE IF NOT EXISTS assignments (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            title       TEXT NOT NULL,
            description TEXT NOT NULL,
            due_date    TEXT NOT NULL,
            posted_on   TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS exam_results (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            student_id INTEGER NOT NULL,
            subject    TEXT NOT NULL,
            mse_marks  REAL DEFAULT 0,
            ese_marks  REAL DEFAULT 0,
            FOREIGN KEY (student_id) REFERENCES students(id)
        );
    """)
    conn.commit()

    conn.close()
