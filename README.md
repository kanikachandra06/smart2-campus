# 🎓 SmartCampus – Student Daily Life & Classroom Navigation System

A full-stack college project built with **Python Flask + SQLite + HTML/CSS/JS**
featuring role-based authentication for Students and Teachers.

---

## 📁 Project Structure

```
SmartCampus/
├── app.py              ← Main Flask application (all routes)
├── database.py         ← DB connection, schema creation, sample data
├── requirements.txt    ← Python dependencies (just Flask!)
├── database.db         ← SQLite database (auto-created on first run)
│
├── templates/
│   ├── index.html              ← Login page (Student + Teacher)
│   ├── student_dashboard.html  ← Student dashboard
│   └── teacher_dashboard.html  ← Teacher dashboard
│
└── static/
    ├── css/
    │   └── style.css   ← Complete stylesheet
    └── js/
        ├── auth.js     ← Login logic
        ├── student.js  ← Student dashboard logic
        └── teacher.js  ← Teacher dashboard logic
```

---

## ⚡ Quick Start (Step-by-Step)

### Step 1 – Install Python
Make sure Python 3.8+ is installed. Check with:
```bash
python --version
```

### Step 2 – Open in VS Code
Open the `SmartCampus` folder in VS Code:
```
File → Open Folder → Select SmartCampus
```

### Step 3 – Open Terminal in VS Code
```
Terminal → New Terminal  (or Ctrl + `)
```

### Step 4 – Install Flask
```bash
pip install flask
```
Or using the requirements file:
```bash
pip install -r requirements.txt
```

### Step 5 – Run the App
```bash
python app.py
```

You will see:
```
✅ SmartCampus Server Running!
🌐 Open: http://127.0.0.1:5000
```

### Step 6 – Open in Browser
Go to: **http://127.0.0.1:5000**

---

## 🔐 Demo Login Credentials

### Students
| Name          | Roll Number |
|---------------|-------------|
| Arjun Sharma  | MCA2401     |
| Priya Patel   | MCA2402     |
| Rahul Verma   | MCA2403     |
| Sneha Gupta   | MCA2404     |
| Vikram Singh  | MCA2405     |

### Teachers
| Name               | Teacher ID |
|--------------------|------------|
| Prof. R.K. Sharma  | TCH001     |
| Prof. Meena Joshi  | TCH002     |
| Prof. Amit Kumar   | TCH003     |
| Prof. Sunita Rao   | TCH004     |

---

## 🗄️ Database Schema

```sql
students   (id, name, roll, branch, semester)
teachers   (id, name, teacher_id, subject)
attendance (id, student_id, subject, total_classes, attended_classes)
timetable  (id, day, time_slot, subject, teacher, room)
fees       (id, student_id, total_fee, paid_fee)
notifications (id, title, message, date)
navigation (id, from_location, to_location, steps)
```

---

## 🌐 API Routes Reference

### Auth
| Method | Route            | Description          |
|--------|------------------|----------------------|
| POST   | /login/student   | Student login        |
| POST   | /login/teacher   | Teacher login        |
| GET    | /logout          | Logout               |
| GET    | /session-info    | Check current session|

### Student APIs
| Method | Route                    | Description              |
|--------|--------------------------|--------------------------|
| GET    | /student/dashboard       | Dashboard data           |
| GET    | /student/attendance      | Subject-wise attendance  |
| GET    | /student/timetable       | Weekly timetable         |
| GET    | /student/fees            | Fee details              |
| GET    | /student/notifications   | All notifications        |
| GET    | /student/navigation      | Campus navigation        |

### Teacher APIs
| Method | Route                    | Description              |
|--------|--------------------------|--------------------------|
| GET    | /teacher/dashboard       | Teacher dashboard        |
| GET    | /teacher/students        | All students list        |
| POST   | /teacher/attendance      | Add attendance record    |
| PUT    | /teacher/attendance      | Update attendance record |
| POST   | /teacher/notifications   | Post new notification    |
| GET    | /teacher/timetable       | View timetable           |

---

## 🛠️ API Usage Examples (fetch)

### Login as Student
```javascript
const res = await fetch("/login/student", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ name: "Arjun Sharma", roll: "MCA2401" })
});
const data = await res.json();
// data.redirect → "/student/dashboard-page"
```

### Add Attendance (Teacher)
```javascript
const res = await fetch("/teacher/attendance", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    student_id: 1,
    subject: "Web Technology",
    total_classes: 30,
    attended_classes: 28
  })
});
```

### Find Navigation Route
```javascript
const res = await fetch("/student/navigation?from=Main Gate&to=Lab 201");
const data = await res.json();
// data.route.steps → "Step1|Step2|Step3"
```

---

## 🔄 Reset Database
To start fresh with new sample data, simply delete `database.db` and restart:
```bash
# Delete the database
del database.db        # Windows
rm database.db         # Mac/Linux

# Restart server
python app.py
```

---

## 📝 Notes for MCA Project Report
- **Frontend**: HTML5, CSS3 (Flexbox/Grid), Vanilla JavaScript (fetch API)
- **Backend**: Python Flask (micro web framework)
- **Database**: SQLite3 (file-based, no setup needed)
- **Auth**: Flask session-based (server-side sessions)
- **Architecture**: REST API with JSON responses
- **Security**: Role-based access control (RBAC)
