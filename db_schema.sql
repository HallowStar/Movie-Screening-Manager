
-- This makes sure that foreign_key constraints are observed and that errors will be thrown for violations
PRAGMA foreign_keys=ON;

BEGIN TRANSACTION;

-- Create your tables with SQL commands here (watch out for slight syntactical differences with SQLite vs MySQL)

-- Table for site
CREATE TABLE IF NOT EXISTS sites (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT NOT NULL
);

-- Table for organisers
CREATE TABLE IF NOT EXISTS organisers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    site_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    hashed_password TEXT NOT NULL,
    FOREIGN KEY (site_id) REFERENCES sites(id) ON DELETE CASCADE
);

-- Table for events
CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    organiser_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    type TEXT NOT NULL, -- 'screening', 'panel talk', etc
    genre TEXT, -- 'horror', 'romance', etc
    status TEXT NOT NULL, -- 'draft' or 'published'
    screening_date TEXT NOT NULL,
    date_created TEXT NOT NULL,
    date_modified TEXT NOT NULL,
    date_published TEXT,
    standard_price REAL NOT NULL,
    standard_capacity INTEGER NOT NULL,
    concession_price REAL NOT NULL,
    concession_capacity INTEGER NOT NULL,
    FOREIGN KEY (organiser_id) REFERENCES organisers(id) ON DELETE RESTRICT
);

-- Table for promo codes
CREATE TABLE IF NOT EXISTS promo_codes (
    code TEXT PRIMARY KEY,
    discount_type TEXT NOT NULL, -- 'percentage' or 'fixed number'
    discount_value REAL NOT NULL,
    applicable_to TEXT NOT NULL
);

-- Table for bookings
CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id INTEGER NOT NULL,
    date TEXT NOT NULL,
    attendee_name TEXT NOT NULL,
    standard_qty INTEGER NOT NULL,
    concession_qty INTEGER NOT NULL,
    promo_code TEXT,
    total_amount REAL NOT NULL,
    FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE RESTRICT,
    FOREIGN KEY (promo_code) REFERENCES promo_codes(code) ON DELETE SET NULL
);

-- Insert data for the site
INSERT INTO sites(name, description) VALUES('Hallow Cinema', 'Introductin Hallow Cinema which offers your various experiences such as VR movie, screenings, panel talks and many more');

COMMIT;

