const express = require("express");
const router = express.Router();
const bcrypt = require("bcrypt");
const db = global.db;

// Handle requests to the organiser portal
router.get("/", function (req, res) {
  res.render("organiser.ejs");
});

/**
 * @desc Display the register form page
 */
router.get("/register", function (req, res) {
  res.render("register.ejs", { error: null });
});

/**
 * @desc Handle request based on the user submitted register form
 */
router.post("/register", async function (req, res) {
  const { name, email, password, confirmPassword } = req.body;

  console.log(name, email, password, confirmPassword);

  // Check for missing fields
  if (!name || !email || !password || !confirmPassword) {
    return res.render("register.ejs", {
      error: "All fields are required",
    });
  }

  // Check if the password and confirmPassword is matched
  if (password !== confirmPassword) {
    return res.render("register.ejs", {
      error: "Password does not match",
    });
  }

  // Database Query
  db.get(
    "SELECT * FROM organisers WHERE email = ?",
    [email],
    function (err, result) {
      if (err) {
        return res.render("error.ejs", {
          status: 500,
          message: "Database Error during registration",
        });
      }

      if (result) {
        return res.render("error.ejs", {
          status: 400,
          message: "Email already exist",
        });
      }
    },
  );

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
    "INSERT INTO organisers (name, email, hashed_password) VALUES(?,?,?)",
    [name, email, hashedPassword],
    function (err, result) {
      if (err) {
        res.render("error", {
          status: 500,
          message: "Error inserting new organiser to database",
        });
      }

      res.render()
    },
  );
});

module.exports = router;
