const { check, validationResult } = require("express-validator");

const validateRegistration = [
  check("name").notEmpty().withMessage("Name is required "),

  // Check if email is valid
  check("email")
    .trim()
    .normalizeEmail()
    .isEmail()
    .withMessage("Please provide a valid email address"),

  // Check if password length is at least 8 characters
  check("password")
    .isLength({ min: 8 })
    .withMessage("Password must be at least 8 characters long"),

  // Check if confirm password matched with the pasword
  check("confirmPassword").custom((value, { req }) => {
    if (value !== req.body.password) {
      throw new Error("Password do not match");
    }

    return true;
  }),

  check("siteName")
    .notEmpty()
    .withMessage("Please select a cinema site location"),
];

const validateLogin = [
  check("email")
    .trim()
    .normalizeEmail()
    .isEmail()
    .withMessage("Please provide a valid email address"),

  // Check if password length is at least 8 characters
  check("password").notEmpty().withMessage("Password field must not be empty"),
];

const validateSiteSetting = [
  check("name").notEmpty().withMessage("Site Name must not be empty"),
  check("description")
    .notEmpty()
    .withMessage("Site description must not be empty"),
];

const validateEvent = [
  check("title").notEmpty().withMessage("Event title must not be empty"),

  check("description")
    .notEmpty()
    .withMessage("Event description must not be empty"),

  check("type").notEmpty().withMessage("Event Type should not be empty"),

  // Check if the date format is correct and if it is after the date of publication
  check("screening_date")
    .notEmpty()
    .withMessage("Screening Date should not be empty")
    .isISO8601()
    .withMessage("Please provide a valid showtime calendar date.")
    .custom((value) => {
      const currentTime = new Date();
      const selectedTime = new Date(value);

      if (selectedTime <= currentTime) {
        throw new Error(
          "The screening date must be set in the future. Past showtimes are invalid",
        );
      }

      return true;
    }),

  // Check if price is not negative number
  check("standard_price")
    .isFloat({ min: 0.0 })
    .withMessage("Standard ticket price must be a valid positive number"),

  check("concession_price")
    .isFloat({ min: 0.0 })
    .withMessage("Concession ticket price must be a valid positive number"),

  check("standard_amount")
    .isInt({ min: 0 })
    .withMessage("Standard ticket amount must be positive"),

  check("concession_amount")
    .isInt({ min: 0 })
    .withMessage("Concession ticket amount must be positive "),
];

const validateBookingForm = [
  check("name").notEmpty().withMessage("Attendee Name Must Not be Empty"),
  check("standard_qty")
    .default(0)
    .toInt()
    .isInt({ min: 0 })
    .withMessage("Ticket quantity should be a valid positive number"),

  check("concession_qty")
    .default(0)
    .toInt()
    .isInt({ min: 0 })
    .withMessage("Ticket quantity should be a valid positive number"),
];

module.exports = {
  validateRegistration,
  validateLogin,
  validateSiteSetting,
  validateEvent,
  validateBookingForm,
};
