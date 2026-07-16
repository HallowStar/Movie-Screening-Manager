/**
 * index.js
 * This is your main app entry point
 */

// Set up express, bodyparser and EJS
const express = require("express");
const app = express();
const port = 3000;
var bodyParser = require("body-parser");
const session = require("express-session");
const sanitizer = require("express-sanitizer");

app.use(bodyParser.urlencoded({ extended: true }));
app.set("view engine", "ejs"); // set the app to use ejs for rendering
app.use(express.static(__dirname + "/public")); // set location of static files
app.use(sanitizer());

// Use sessions to store temporary data
app.use(
  session({
    secret: "super-secret-key",
    resave: false,
    saveUninitialized: false,
    cookie: {
      maxAge: 1000 * 60 * 30, // 30 minutes until it expires
      secure: false,
    },
  }),
);

// Set up SQLite
// Items in the global namespace are accessible throught out the node application
const sqlite3 = require("sqlite3").verbose();
global.db = new sqlite3.Database("./database.db", function (err) {
  if (err) {
    console.error(err);
    process.exit(1); // bail out we can't connect to the DB
  } else {
    console.log("Database connected");
    global.db.run("PRAGMA foreign_keys=ON"); // tell SQLite to pay attention to foreign key constraints
  }
});

// Handle requests to the home page
app.get("/", (req, res) => {
  res.render("home.ejs");
});

// Add all the route handlers in usersRoutes to the app under the path /users
const organiserRoutes = require("./routes/organiser");
const attendeeRoutes = require("./routes/attendee");

app.use("/organiser", organiserRoutes);
app.use("/attendee", attendeeRoutes);

// Handle requests to the 404 page
app.use((req, res) => {
  res.render("error.ejs", {
    status: 404,
    message: "Page not found",
    backLink: "/",
  });
});

// Make the web application listen for HTTP requests
app.listen(port, () => {
  console.log(`Example app listening on port ${port}`);
});
