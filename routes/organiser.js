const express = require("express");
const router = express.Router();
const bcrypt = require("bcrypt");
const { all } = require("./users");
const db = global.db;

/**
 * @desc Display the register form page
 */
router.get("/register", function (req, res) {
  // Query for sites data to be put on the select form
  db.all("SELECT * FROM sites", function (err, result) {
    if (err)
      return res.render("error", {
        status: 500,
        message: "Error fetching sites from database",
      });

    res.render("register.ejs", { error: null, sites: result });
  });
});

/**
 * @desc Handle request based on the user submitted register form
 */
router.post("/register", async function (req, res) {
  const { name, email, password, confirmPassword, siteName } = req.body;

  console.log(name, email, password, confirmPassword, siteName);

  //
  function sendError(errorMessage) {
    db.all("SELECT * FROM sites", function (err, sitesList) {
      if (err) {
        return res.render("error.ejs", {
          status: 500,
          message: "Database error fetching sites.",
        });
      }

      return res.render("register.ejs", {
        error: errorMessage,
        sites: sitesList,
      });
    });
  }

  // Check for missing fields
  if (!name || !email || !password || !confirmPassword || !siteName) {
    return sendError("All fields are required");
  }

  // Check if the password and confirmPassword is matched
  if (password !== confirmPassword) {
    return sendError("Password does not matched");
  }

  // Database Query

  // Check if email already exist inside the database
  db.get(
    "SELECT * FROM organisers WHERE email = ?",
    [email],
    function (err, organiserResult) {
      if (err) {
        return res.render("error.ejs", {
          status: 500,
          message: "Database Error during registration",
        });
      }

      if (organiserResult) {
        return sendError("Email already exists");
      }

      // Check if site exists in database
      db.get(
        "SELECT * FROM sites WHERE name = ?",
        [siteName],
        async function (err, siteResult) {
          if (err) {
            return res.render("error.ejs", {
              status: 500,
              message: "Database Error during registration",
            });
          }

          console.log("Site name Checking Result : ", siteResult);

          if (!siteResult) {
            return res.render("error.ejs", {
              status: 400,
              message: "Site does not exist",
            });
          }

          // Hash password
          const hashedPassword = await bcrypt.hash(password, 10);
          console.log(hashedPassword);

          // Check if password hash works
          if (!hashedPassword)
            return res.render("error", {
              status: 500,
              message: "Password hashing failed",
            });

          // Insert new organiser to Database
          db.run(
            "INSERT INTO organisers (name, email, hashed_password, site_id) VALUES(?,?,?,?)",
            [name, email, hashedPassword, siteResult.id],
            function (err1) {
              console.log(err1);
              if (err1) {
                return res.render("error", {
                  status: 500,
                  message: "Error inserting new organiser to database",
                });
              }

              return res.render("success", {
                message:
                  "You have registered successfully. Please login to your account",
              });
            },
          );
        },
      );
    },
  );
});

/**
 * @desc Display the login form page
 */
router.get("/login", async function (req, res) {
  res.render("login", { error: null });
});

/**
 * @desc Handle request when user logins to the app
 */
router.post("/login", async function (req, res) {
  const { email, password } = req.body;

  function sendError(errorMessage) {
    db.all("SELECT * FROM sites", function (err, sitesList) {
      if (err) {
        return res.render("error.ejs", {
          status: 500,
          message: "Database error fetching sites.",
        });
      }

      return res.render("login.ejs", {
        error: errorMessage,
        sites: sitesList,
      });
    });
  }

  // Validation
  if (!email || !password) {
    return sendError("All fields are required");
  }

  // Check if email exists
  db.get(
    "SELECT * FROM organisers WHERE email = ?",
    [email],
    async function (err, result) {
      if (err)
        return res.render("error", {
          status: 500,
          message: "Error fetching organiser data from database",
        });

      if (!result) return sendError("Email or Password is incorrect");

      // Compare password
      const comparePassword = await bcrypt.compare(
        password,
        result.hashed_password,
      );

      if (!comparePassword) return sendError("Email or Password is incorrect");

      // If the password is correct
      req.session.loggedIn = true;
      req.session.organiserId = result.id;
      req.session.siteId = result.site_id;
      req.session.name = result.name;

      // Redirect to the organiser home page
      res.redirect("/organiser");
    },
  );
});

// Apply middleware for authentication
function checkAuth(req, res, next) {
  if (req.session.loggedIn) {
    next();
  } else {
    res.redirect("/organiser/login");
  }
}

// Handle requests to the organiser portal
router.get("/", checkAuth, function (req, res) {
  const organiserId = req.session.organiserId;
  const siteId = req.session.siteId;

  // Query list of events
  db.all(
    "SELECT * FROM events WHERE organiser_id = ?",
    [organiserId],
    function (err, result) {
      if (err) {
        return res.render("error.ejs", {
          status: 500,
          message: "Database error fetching events.",
        });
      }

      // Query site settings
      db.get(
        "SELECT * FROM sites WHERE id = ?",
        [siteId],
        function (err, siteResult) {
          if (err) {
            return res.render("error.ejs", {
              status: 500,
              message: "Database error fetching site settings.",
            });
          }

          // Format Dates
          const formattedEvents = result.map((event) => {
            const displayOptions = {
              day: "numeric",
              month: "short",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
              hour12: false,
            };

            return {
              ...event,
              // Convert to human-readable time format
              screening_date: event.screening_date
                ? new Date(event.screening_date).toLocaleDateString(
                    "en-GB",
                    displayOptions,
                  )
                : "Not Scheduled",
              date_created: event.date_created
                ? new Date(event.date_created).toLocaleDateString(
                    "en-GB",
                    displayOptions,
                  )
                : "N/A",
              date_modified: event.date_modified
                ? new Date(event.date_modified).toLocaleDateString(
                    "en-GB",
                    displayOptions,
                  )
                : "N/A",
            };
          });

          res.render("organiser", {
            events: formattedEvents,
            organiser: req.session.name,
            site: siteResult,
          });
        },
      );
    },
  );
});

router.get("/create", checkAuth, function (req, res) {
  res.render("add-event.ejs");
});

router.post("/create", checkAuth, function (req, res) {
  const {
    title,
    description,
    type,
    genre,
    screening_date,
    standard_price,
    standard_amount,
    concession_price,
    concession_amount,
  } = req.body;

  if (
    !title ||
    !description ||
    !type ||
    !screening_date ||
    !standard_price ||
    !standard_amount ||
    !concession_price ||
    !concession_amount
  ) {
    return res.render("error", {
      status: 400,
      message: "Missing fields required",
    });
  }

  // Get date information
  const date_published = "Not Published";
  const date_created = new Date().toISOString().slice(0, 16);
  const date_modified = new Date().toISOString().slice(0, 16);

  // Insert to database
  db.run(
    "INSERT INTO events(organiser_id, title, description, type, genre, status, screening_date, date_created, date_modified, date_published, standard_price, standard_capacity, concession_price, concession_capacity) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [
      req.session.organiserId,
      title,
      description,
      type,
      genre,
      "draft",
      screening_date,
      date_created,
      date_modified,
      date_published,
      parseFloat(standard_price),
      parseInt(standard_amount),
      parseFloat(concession_price),
      parseInt(concession_amount),
    ],
    function (err, result) {
      if (err) {
        return res.render("error.ejs", {
          status: 500,
          message: "Database error inserting event.",
        });
      }

      res.redirect("/organiser");
    },
  );
});

module.exports = router;
