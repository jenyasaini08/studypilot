
from flask import Flask, render_template, request, redirect, url_for, jsonify
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import inspect, text
from datetime import datetime

from modules.notes_summarizer import summarize_notes
from modules.quiz_generator import generate_quiz


app = Flask(__name__)

app.config["SQLALCHEMY_DATABASE_URI"] = "sqlite:///studypilot.db"
app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False

db = SQLAlchemy(app)


# =====================================
# DATABASE MODELS
# =====================================

class Subject(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    description = db.Column(db.String(300))


class Task(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(150), nullable=False)
    description = db.Column(db.String(300))
    due_date = db.Column(db.String(20))
    priority = db.Column(db.String(20), default="Medium")
    completed = db.Column(db.Boolean, default=False)

    subject_id = db.Column(
        db.Integer,
        db.ForeignKey("subject.id"),
        nullable=True
    )

    subject = db.relationship("Subject", backref="tasks")


class StudySession(db.Model):
    id = db.Column(db.Integer, primary_key=True)

    subject_id = db.Column(
        db.Integer,
        db.ForeignKey("subject.id"),
        nullable=True
    )

    day = db.Column(db.String(20), nullable=False)
    topic = db.Column(db.String(150), nullable=False)
    start_time = db.Column(db.String(10), nullable=False)
    end_time = db.Column(db.String(10), nullable=False)

    subject = db.relationship("Subject")


# =====================================
# DASHBOARD
# =====================================

@app.route("/")
def home():

    search = request.args.get("search", "").strip()
    priority = request.args.get("priority", "")
    status = request.args.get("status", "")

    query = Task.query

    if search:
        query = query.filter(
            db.or_(
                Task.title.ilike(f"%{search}%"),
                Task.description.ilike(f"%{search}%")
            )
        )

    if priority in ["High", "Medium", "Low"]:
        query = query.filter_by(priority=priority)

    if status == "pending":
        query = query.filter_by(completed=False)
    elif status == "completed":
        query = query.filter_by(completed=True)

    tasks = query.order_by(Task.id.desc()).all()

    subjects = Subject.query.order_by(Subject.name).all()

    study_sessions = StudySession.query.order_by(
        StudySession.day,
        StudySession.start_time
    ).all()

    # BASIC TASK STATISTICS
    total_tasks = Task.query.count()
    completed_tasks = Task.query.filter_by(completed=True).count()
    pending_tasks = total_tasks - completed_tasks

    completion_rate = (
        round((completed_tasks / total_tasks) * 100)
        if total_tasks else 0
    )

    # TASK STATUS ANALYTICS
    task_status_data = {
        "completed": completed_tasks,
        "pending": pending_tasks
    }

    # SUBJECT-WISE TASK ANALYTICS
    subject_stats = []

    for subject in subjects:

        subject_total = Task.query.filter_by(
            subject_id=subject.id
        ).count()

        subject_completed = Task.query.filter_by(
            subject_id=subject.id,
            completed=True
        ).count()

        subject_stats.append({
            "name": subject.name,
            "total": subject_total,
            "completed": subject_completed,
            "pending": subject_total - subject_completed
        })

    # WEEKLY STUDY SESSION ANALYTICS
    days = [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
        "Sunday"
    ]

    daily_session_stats = []

    for day in days:

        session_count = StudySession.query.filter_by(
            day=day
        ).count()

        daily_session_stats.append({
            "day": day,
            "count": session_count
        })

    schedule_error = request.args.get("schedule_error", "")

    return render_template(
        "index.html",
        tasks=tasks,
        subjects=subjects,
        study_sessions=study_sessions,

        total_tasks=total_tasks,
        completed_tasks=completed_tasks,
        pending_tasks=pending_tasks,
        completion_rate=completion_rate,

        task_status_data=task_status_data,
        subject_stats=subject_stats,
        daily_session_stats=daily_session_stats,

        search=search,
        priority=priority,
        status=status,
        schedule_error=schedule_error
    )


# =====================================
# TASK MANAGEMENT
# =====================================

@app.route("/add-task", methods=["POST"])
def add_task():

    title = request.form.get("title", "").strip()
    subject_id = request.form.get("subject_id", type=int)

    selected_subject = (
        db.session.get(Subject, subject_id)
        if subject_id else None
    )

    if title:

        task = Task(
            title=title,
            description=request.form.get("description", "").strip(),
            due_date=request.form.get("due_date", ""),
            priority=request.form.get("priority", "Medium"),
            subject=selected_subject
        )

        db.session.add(task)
        db.session.commit()

    return redirect(url_for("home"))


@app.route("/edit-task/<int:task_id>", methods=["GET", "POST"])
def edit_task(task_id):

    task = db.session.get(Task, task_id)

    if not task:
        return redirect(url_for("home"))

    if request.method == "POST":

        title = request.form.get("title", "").strip()

        if title:

            task.title = title
            task.description = request.form.get("description", "")
            task.due_date = request.form.get("due_date", "")
            task.priority = request.form.get("priority", "Medium")

            subject_id = request.form.get("subject_id", type=int)

            task.subject = (
                db.session.get(Subject, subject_id)
                if subject_id else None
            )

            db.session.commit()

            return redirect(url_for("home"))

    subjects = Subject.query.order_by(Subject.name).all()

    return render_template(
        "edit_task.html",
        task=task,
        subjects=subjects
    )


@app.route("/complete-task/<int:task_id>", methods=["POST"])
def complete_task(task_id):

    task = db.session.get(Task, task_id)

    if task:
        task.completed = not task.completed
        db.session.commit()

    return redirect(url_for("home"))


@app.route("/delete-task/<int:task_id>", methods=["POST"])
def delete_task(task_id):

    task = db.session.get(Task, task_id)

    if task:
        db.session.delete(task)
        db.session.commit()

    return redirect(url_for("home"))


# =====================================
# SUBJECT MANAGEMENT
# =====================================

@app.route("/add-subject", methods=["POST"])
def add_subject():

    name = request.form.get("name", "").strip()
    description = request.form.get("description", "").strip()

    if name:

        subject = Subject(
            name=name,
            description=description
        )

        db.session.add(subject)
        db.session.commit()

    return redirect(url_for("home") + "#subjects")


@app.route("/delete-subject/<int:subject_id>", methods=["POST"])
def delete_subject(subject_id):

    subject = db.session.get(Subject, subject_id)

    if subject:

        for task in subject.tasks:
            task.subject = None

        sessions = StudySession.query.filter_by(
            subject_id=subject.id
        ).all()

        for session in sessions:
            session.subject = None

        db.session.delete(subject)
        db.session.commit()

    return redirect(url_for("home") + "#subjects")


# =====================================
# WEEKLY TIMETABLE
# =====================================

@app.route("/add-study-session", methods=["POST"])
def add_study_session():

    day = request.form.get("day", "").strip()
    topic = request.form.get("topic", "").strip()
    start_time = request.form.get("start_time", "").strip()
    end_time = request.form.get("end_time", "").strip()
    subject_id = request.form.get("subject_id", type=int)

    valid_days = [
        "Monday", "Tuesday", "Wednesday",
        "Thursday", "Friday", "Saturday", "Sunday"
    ]

    try:
        start = datetime.strptime(start_time, "%H:%M")
        end = datetime.strptime(end_time, "%H:%M")
    except ValueError:
        return redirect(
            url_for("home", schedule_error="invalid") + "#weekly-timetable"
        )

    if day not in valid_days or not topic or start >= end:
        return redirect(
            url_for("home", schedule_error="invalid") + "#weekly-timetable"
        )

    existing_sessions = StudySession.query.filter_by(day=day).all()

    for existing in existing_sessions:

        existing_start = datetime.strptime(
            existing.start_time, "%H:%M"
        )

        existing_end = datetime.strptime(
            existing.end_time, "%H:%M"
        )

        overlaps = (
            start < existing_end
            and end > existing_start
        )

        if overlaps:
            return redirect(
                url_for("home", schedule_error="overlap") + "#weekly-timetable"
            )

    selected_subject = (
        db.session.get(Subject, subject_id)
        if subject_id else None
    )

    session = StudySession(
        day=day,
        topic=topic,
        start_time=start_time,
        end_time=end_time,
        subject=selected_subject
    )

    db.session.add(session)
    db.session.commit()

    return redirect(url_for("home") + "#weekly-timetable")


@app.route("/delete-study-session/<int:session_id>", methods=["POST"])
def delete_study_session(session_id):

    session = db.session.get(StudySession, session_id)

    if session:
        db.session.delete(session)
        db.session.commit()

    return redirect(url_for("home") + "#weekly-timetable")


# =====================================
# NOTES SUMMARIZER
# =====================================

@app.route("/summarize-notes", methods=["POST"])
def summarize_notes_route():

    data = request.get_json(silent=True) or {}
    notes = data.get("notes", "").strip()

    if not notes:
        return jsonify({
            "error": "Please enter your notes."
        }), 400

    summary = summarize_notes(notes)

    return jsonify({
        "summary": summary
    })


# =====================================
# QUIZ GENERATOR
# =====================================

@app.route("/generate-quiz", methods=["POST"])
def generate_quiz_route():

    data = request.get_json(silent=True) or {}
    notes = data.get("notes", "").strip()

    if not notes:
        return jsonify({
            "error": "Please enter your notes."
        }), 400

    questions = generate_quiz(notes)

    if not questions:
        return jsonify({
            "error": "Not enough suitable content. Please paste longer notes."
        }), 400

    return jsonify({
        "questions": questions
    })


# =====================================
# DATABASE INITIALIZATION
# =====================================

with app.app_context():

    db.create_all()

    task_columns = [
        column["name"]
        for column in inspect(db.engine).get_columns("task")
    ]

    if "subject_id" not in task_columns:

        with db.engine.begin() as connection:

            connection.execute(
                text(
                    "ALTER TABLE task ADD COLUMN subject_id INTEGER REFERENCES subject(id)"
                )
            )


# =====================================
# RUN APPLICATION
# =====================================

if __name__ == "__main__":
    app.run(debug=True, port=5001)
