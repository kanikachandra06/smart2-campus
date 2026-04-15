import sqlite3
import os
import itertools

db_path = os.path.join(os.path.dirname(__file__), 'database.db')
conn = sqlite3.connect(db_path)
c = conn.cursor()

# Get all known locations from DB
c.execute("SELECT DISTINCT from_location FROM navigation UNION SELECT DISTINCT to_location FROM navigation")
locations = set([row[0] for row in c.fetchall()])

# Add all locations seen in the screenshot dropdown (just in case they aren't all in DB yet)
screen_locs = [
    "Library", "Room 101", "Room 103", "Room 102", "Main Gate", 
    "Lab 201", "Seminar Hall", "Canteen", "Lab 202", "Principal Office"
]
locations.update(screen_locs)

# Prevent duplicating existing pairs (treat A->B same as B->A as app.py handles reverse)
c.execute("SELECT from_location, to_location FROM navigation")
existing = set()
for row in c.fetchall():
    existing.add((row[0], row[1]))
    existing.add((row[1], row[0]))

count = 0
# Create a generic route for EVERY possible pair of locations that doesn't exist yet
for loc1, loc2 in itertools.combinations(locations, 2):
    if (loc1, loc2) not in existing:
        steps = f"Exit {loc1}|Proceed to the central campus hallway|Follow the overhead directional signs for {loc2}|Arrive at {loc2}"
        c.execute("INSERT INTO navigation (from_location, to_location, steps) VALUES (?, ?, ?)", (loc1, loc2, steps))
        # Add to existing so we don't somehow duplicate
        existing.add((loc1, loc2))
        existing.add((loc2, loc1))
        count += 1

conn.commit()
conn.close()

print(f"✅ Added {count} missing routes combinations to cover all possible pairs!")