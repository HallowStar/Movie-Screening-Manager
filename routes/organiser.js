const express = require("express");
const router = express.Router();
const bcrypt = require("bcrypt");
const {
  validateRegistration,
  validateLogin,
  validateSiteSetting,
  validateEvent,
} = require("../validator");
const { validationResult } = require("express-validator");
const db = global.db;

/**
 * @desc Display the register form page
 */
router.get("/register", function (req, res) {
  // Query for sites data to be put on the select form
  db.all("SELECT * FROM sites", function (err, result) {
    if (err) {
      console.log(err);
      return res.render("error", {
        status: 500,
        message: "Error fetching sites from database",
        backLink: "/organiser/register",
      });
    }

    // Renders the register page
    return res.render("register.ejs", { error: null, sites: result });
  });
});

/**
 * @desc Handle request based on the user submitted register form
 */
router.post("/register", validateRegistration, async function (req, res) {
  // Check if error exists when filling in form
  function sendError(errorMessage) {
    db.all("SELECT * FROM sites", function (err, sitesList) {
      if (err) {
        console.log(err);
        return res.render("error.ejs", {
          status: 500,
          message: "Database error fetching sites.",
          backLink: "/organiser/register",
        });
      }

      return res.render("register.ejs", {
        error: errorMessage,
        sites: sitesList,
      });
    });
  }

  // Validate errors from the validation
  const errors = validationResult(req);

  // Get the error message from the validator
  if (!errors.isEmpty()) {
    const firstErrorMessage = errors.array()[0].msg;
    return sendError(firstErrorMessage);
  }

  // Sanitize fields before destructuring
  req.body.name = req.sanitize(req.body.name);
  req.body.email = req.sanitize(req.body.email);
  req.body.siteName = req.sanitize(req.body.siteName);

  const { name, email, password, confirmPassword, siteName } = req.body;

  // Database Query
  // Check if email already exist inside the database
  db.get(
    "SELECT * FROM organisers WHERE email = ?",
    [email],
    function (err, organiserResult) {
      if (err) {
        console.log(err);
        return res.render("error.ejs", {
          status: 500,
          message: "Database Error during registration",
          backLink: "/organiser/register",
        });
      }

      // Check if email exist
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
              backLink: "/organiser/register",
            });
          }

          if (!siteResult) {
            return res.render("error.ejs", {
              status: 400,
              message: "Site does not exist",
              backLink: "/organiser/register",
            });
          }

          // Hash password using bcrypt algorithm
          const hashedPassword = await bcrypt.hash(password, 10);

          // Check if password hash works
          if (!hashedPassword)
            return res.render("error.ejs", {
              status: 500,
              message: "Password hashing failed",
              backLink: "/organiser/register",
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
                  backLink: "/organiser/register",
                });
              }

              // Render the success page to show user has registered successfully
              return res.render("success", {
                message:
                  "You have registered successfully. Please login to your account",
                backLink: "/",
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
  return res.render("login", { error: null });
});

/**
 * @desc Handle request when user logins to the app
 */
router.post("/login", validateLogin, async function (req, res) {
  const { email, password } = req.body;

  // Validate error
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    const errorMessage = errors.array()[0].msg;
    return sendError(errorMessage);
  }

  function sendError(errorMessage) {
    db.all("SELECT * FROM sites", function (err, sitesList) {
      if (err) {
        return res.render("error.ejs", {
          status: 500,
          message: "Database error fetching sites.",
          backLink: "/organiser/login",
        });
      }

      return res.render("login.ejs", {
        error: errorMessage,
        sites: sitesList,
      });
    });
  }

  // Database query
  // Check if email exists inside the database
  db.get(
    "SELECT * FROM organisers WHERE email = ?",
    [email],
    async function (err, result) {
      if (err)
        return res.render("error", {
          status: 500,
          message: "Error fetching organiser data from database",
          backLink: "/organiser/login",
        });

      if (!result) return sendError("Email or Password is incorrect");

      // Compare password using the bcrypt algorithm
      const comparePassword = await bcrypt.compare(
        password,
        result.hashed_password,
      );

      if (!comparePassword) return sendError("Email or Password is incorrect");

      // Create a session if user has login sucessfully
      req.session.loggedIn = true;
      req.session.organiserId = result.id;
      req.session.siteId = result.site_id;
      req.session.name = result.name;

      // Redirect to the organiser home page
      return res.redirect("/organiser");
    },
  );
});

/**
 * @desc Check whether the user is authorized
 */
function checkAuth(req, res, next) {
  if (req.session.loggedIn) {
    next();
  } else {
    res.redirect("/organiser/login");
  }
}

/**
 * @desc Display organiser page with events and site settings
 */
router.get("/", checkAuth, function (req, res) {
  const organiserId = req.session.organiserId;
  const siteId = req.session.siteId;

  // Query list of events JOINED with the booking details
  db.all(
    "SELECT events.*, COALESCE(SUM(standard_qty), 0) AS standard_sold, COALESCE(SUM(concession_qty),0) as concession_sold FROM events LEFT JOIN bookings ON bookings.event_id = events.id WHERE events.organiser_id = ? GROUP BY events.id ORDER BY screening_date DESC",
    [organiserId],
    function (err, result) {
      if (err) {
        console.log(err);
        return res.render("error.ejs", {
          status: 500,
          message: "Database error fetching events.",
          backLink: "/organiser",
        });
      }

      // Query site to get site details
      db.get(
        "SELECT * FROM sites WHERE id = ?",
        [siteId],
        function (err, siteResult) {
          if (err) {
            console.log(err);
            return res.render("error.ejs", {
              status: 500,
              message: "Database error fetching site settings.",
              backLink: "/organiser",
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

            // Get the updated tickets amount if bookings exist
            const updatedStandardTicket =
              parseInt(event.standard_capacity) - parseInt(event.standard_sold);

            const updatedConcessionTicket =
              parseInt(event.concession_capacity) -
              parseInt(event.concession_sold);

            return {
              ...event,
              standard_sold: Math.max(0, updatedStandardTicket),
              concession_sold: Math.max(0, updatedConcessionTicket),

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
              date_published: event.date_published
                ? new Date(event.date_published).toLocaleDateString(
                    "en-GB",
                    displayOptions,
                  )
                : "N/A",
            };
          });

          return res.render("organiser", {
            events: formattedEvents,
            organiser: req.session.name,
            site: siteResult,
          });
        },
      );
    },
  );
});

/**
 * @desc Display form page for editing site-setting
 */
router.get("/site-setting", checkAuth, function (req, res) {
  const organiserId = req.session.siteId;

  // Query to get site details
  db.get(
    "SELECT * FROM sites WHERE id = ?",
    [organiserId],
    function (err, result) {
      if (err) {
        console.log(err);
        return res.render("error.ejs", {
          status: 500,
          message: "Database error fetching site-settings",
          backLink: "/organiser/site-setting",
        });
      }

      // Render the site settings
      return res.render("site-settings.ejs", { siteSetting: result });
    },
  );
});

/**
 * @desc Handle request when user edits their site settings
 */
router.post(
  "/site-setting",
  checkAuth,
  validateSiteSetting,
  function (req, res) {
    // Sanitize input
    req.body.name = req.sanitize(req.body.name);
    req.body.description = req.sanitize(req.body.description);

    const { name, description } = req.body;
    const siteId = req.session.siteId;

    // Validate errors
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
      const errorMessage = errors.array()[0].msg;
      return res.render("error", {
        status: 500,
        message: errorMessage,
        backLink: "/organiser/site-setting",
      });
    }

    // Update the sites data
    db.run(
      "UPDATE sites SET name = ?, description = ? WHERE id = ?",
      [name, description, siteId],
      function (err, result) {
        if (err) {
          console.log(err);
          return res.render("error.ejs", {
            status: 500,
            message: "Database error updating site settings",
            backLink: "/organiser/site-setting",
          });
        }

        return res.render("success", {
          message: "Site edited successfully",
          backLink: "/organiser",
        });
      },
    );
  },
);

/**
 * @desc Display a form page to create an event
 */
router.get("/create", checkAuth, function (req, res) {
  return res.render("create-event.ejs");
});

/**
 * @desc Handle request when user creates an event
 */
router.post("/create", checkAuth, validateEvent, function (req, res) {
  // Sanitize input
  req.body.title = req.sanitize(req.body.title);
  req.body.description = req.sanitize(req.body.description);
  req.body.type = req.sanitize(req.body.type);
  req.body.genre = req.sanitize(req.body.genre);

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

  // Validate error
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    const errorMessage = errors.array()[0].msg;
    return res.render("error", {
      status: 400,
      message: errorMessage,
      backLink: "/organiser",
    });
  }

  // Get date information
  const date_published = "Not Published";
  const date_created = new Date().toISOString();
  const date_modified = new Date().toISOString();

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
        console.log(err);
        return res.render("error.ejs", {
          status: 500,
          message: "Database error inserting event.",
          backLink: "/organiser",
        });
      }

      return res.redirect("/organiser");
    },
  );
});

/**
 * @desc Display edit event form page
 */
router.get("/edit/:id", checkAuth, function (req, res) {
  const { id } = req.params;

  // Query event information
  db.get("SELECT * FROM events WHERE id = ?", [id], function (err, result) {
    if (err) {
      return res.render("error", {
        status: 500,
        mesage: "Database error fetching event information",
        backLink: "/organiser",
      });
    }

    if (!result)
      return res.render("error", {
        status: 404,
        message: "Event not found",
        backLink: "/organiser",
      });

    return res.render("edit-event", { event: result });
  });
});

/**
 * @desc Handle request when user edits an event
 */
router.post("/edit/:id", checkAuth, validateEvent, function (req, res) {
  const { id } = req.params;

  // Sanitize input
  req.body.title = req.sanitize(req.body.title);
  req.body.description = req.sanitize(req.body.description);
  req.body.type = req.sanitize(req.body.type);
  req.body.genre = req.sanitize(req.body.genre);

  // Validate errors
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    const errorMessage = errors.array()[0].msg;
    return res.render("error", {
      status: 400,
      message: errorMessage,
      backLink: "/organiser",
    });
  }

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

  // Get current time
  const currentTime = new Date().toISOString().slice(0, 16);

  // Update event details
  db.run(
    "UPDATE events SET title = ?, description = ?, type = ?, genre = ?, screening_date = ?, date_modified = ?, standard_price = ?, standard_capacity = ?, concession_price = ?, concession_capacity = ? WHERE id = ?",
    [
      title,
      description,
      type,
      genre,
      screening_date,
      currentTime,
      standard_price,
      standard_amount,
      concession_price,
      concession_amount,
      id,
    ],
    function (err, result) {
      if (err)
        return res.render("error", {
          status: 500,
          message: "Database error updating event",
          backLink: "/organiser",
        });

      return res.render("success", {
        message: "Event edited sucessfully",
        backLink: "/organiser",
      });
    },
  );
});

/**
 * @desc Handle request when user deletes an event
 */
router.post("/delete/:id", checkAuth, function (req, res) {
  const { id } = req.params;

  // Delete from database
  db.run("DELETE FROM events WHERE id = ?", [id], function (err, result) {
    if (err)
      return res.render("error", {
        status: 500,
        message: "Database error deleting event",
        backLink: "/organiser",
      });

    return res.render("success", {
      message: "Event deleted successfully",
      backLink: "/organiser",
    });
  });
});

/**
 * @desc Handle request when user publishes an event
 */
router.post("/publish/:id", checkAuth, function (req, res) {
  const { id } = req.params;
  const organiserId = req.session.organiserId;

  // Check if event exist
  db.get(
    "SELECT * FROM events WHERE id = ? AND organiser_id = ?",
    [id, organiserId],
    function (error, result) {
      if (error) {
        return res.render("error", {
          status: 500,
          message: "Database error fetching event",
          backLink: "/organiser",
        });
      }

      if (!result)
        return res.render("error.ejs", {
          status: 400,
          message: "Event not found",
          backLink: "/organiser",
        });

      // Get current time
      const currentTime = new Date().toISOString().slice(0, 16);

      // Update status, date_modified and date_published in database
      db.run(
        "UPDATE events SET status = 'published', date_published = ? WHERE id = ?",
        [currentTime, id],
        function (err, updateResult) {
          if (err)
            return res.render("error.ejs", {
              status: 500,
              message: "Database error updating event status",
              backLink: "/organiser",
            });

          return res.render("success", {
            message: "Event published sucessfully",
            backLink: "/organiser",
          });
        },
      );
    },
  );
});

/**
 * @desc Display event participant page
 */
router.get("/participant/:id", checkAuth, function (req, res) {
  const { id } = req.params;

  // Query event details
  db.get("SELECT * FROM events WHERE id = ?", [id], function (err, result) {
    if (err)
      return res.render("error", {
        status: 500,
        message: "Database error fetching event data",
      });

    // Query all bookings based on the event
    db.all(
      "SELECT * FROM bookings WHERE event_id = ?",
      [id],
      function (err, bookingResult) {
        if (err)
          return res.render("error", {
            status: 500,
            message: "Database error fetching booking data",
          });

        let totalRevenue = 0;

        // Calculate total revenue for an event
        bookingResult.forEach((booking) => {
          const total =
            result.standard_price * booking.standard_qty +
            result.concession_price * booking.concession_qty;
          totalRevenue += total;
        });

        return res.render("organiser-event-participant.ejs", {
          bookings: bookingResult,
          totalRevenue,
          event: result,
        });
      },
    );
  });
});

/**
 * @desc Handle request when user logs out from an organiser
 */
router.get("/logout", function (req, res) {
  // Destroy session
  req.session.destroy(() => {
    res.redirect("/");
  });
});

module.exports = router;
