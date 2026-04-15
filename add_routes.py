import sqlite3
import os

db_path = os.path.join(os.path.dirname(__file__), 'database.db')
conn = sqlite3.connect(db_path)
c = conn.cursor()

routes = [
    ('Library', 'Room 101', 'Exit Library|Walk towards Admin Block|Room 101 is straight ahead on Ground Floor'),
    ('Library', 'Room 102', 'Exit Library|Walk towards Admin Block|Room 102 is next to Room 101'),
    ('Room 101', 'Library', 'Exit Room 101|Turn around and walk straight|Library is the blue building'),
    ('Library', 'Lab 201', 'Exit Library|Take the staircase to 2nd Floor|Lab 201 is first room on left')
]

for from_loc, to_loc, inst in routes:
    c.execute("INSERT INTO navigation (from_location, to_location, steps) VALUES (?, ?, ?)", (from_loc, to_loc, inst))

conn.commit()
conn.close()
print("Added missing routes.")