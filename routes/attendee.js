const express = require("express");
const { validateBookingForm } = require("../validator");
const { validationResult } = require("express-validator");
const router = express.Router();
const db = global.db;

/**
 * @desc Display the site selection page
 */
router.get("/", function (req, res) {
  db.all("SELECT * FROM sites", function (err, result) {
    if (err)
      return res.render("error.ejs", {
        status: 500,
        message: "Database error fetching sites data",
        backLink: "/",
      });

    return res.render("attendee.ejs", { sites: result });
  });
});

/**
 * @desc Display the specific site attendee home page
 */
router.get("/:id/", function (req, res) {
  const { id } = req.params;

  // Check if the site exist
  db.get("SELECT * FROM sites WHERE id = ?", [id], function (err, siteResult) {
    if (err)
      return res.render("error.ejs", {
        status: 500,
        message: "Database error fetching sites data",
        backLink: "/",
      });

    if (!siteResult)
      return res.render("error.ejs", {
        status: 400,
        message: "Site does not exist",
        backLink: "/",
      });

    // Fetch events from the database JOINED with the organisation to get the site id
    db.all(
      "SELECT e.*, o.name, o.site_id FROM events e JOIN organisers o ON e.organiser_id = o.id WHERE o.site_id = ? AND e.status = 'published' ORDER BY e.screening_date ASC ",
      [id],
      function (err, result) {
        if (err)
          return res.render("error.ejs", {
            status: 500,
            message: "Database error fetching events data",
            backLink: "/",
          });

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

        return res.render("attendee-home.ejs", { events: formattedEvents });
      },
    );
  });
});

/**
 * @desc Display the event form booking page
 */
router.get("/:id/event/:eventId", function (req, res) {
  const { id, eventId } = req.params;

  // Get the event details (total tickets left)
  db.get(
    "SELECT events.*, organisers.name FROM events JOIN organisers ON organisers.id = events.organiser_id WHERE events.id = ?",
    [eventId],
    function (err, result) {
      if (err)
        return res.render("error.ejs", {
          status: 500,
          message: "Database error fetching events data",
          backLink: `/attendee/${id}/`,
        });

      if (!result)
        return res.render("error.ejs", {
          status: 400,
          message: "Event not found",
          backLink: `/attendee/${id}`,
        });

      const displayOptions = {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      };

      // Format the event based for the date
      const formattedEvent = {
        ...result,
        screening_date: result.screening_date
          ? new Date(result.screening_date).toLocaleDateString(
              "en-GB",
              displayOptions,
            )
          : "Not Scheduled",
        date_created: result.date_created
          ? new Date(result.date_created).toLocaleDateString(
              "en-GB",
              displayOptions,
            )
          : "N/A",
        date_modified: result.date_modified
          ? new Date(result.date_modified).toLocaleDateString(
              "en-GB",
              displayOptions,
            )
          : "N/A",
      };

      // Query total quantity of the bookings based on an event
      db.get(
        "SELECT COALESCE(SUM(standard_qty),0) AS standard_sold, COALESCE(SUM(concession_qty),0) AS concession_sold FROM bookings WHERE event_id = ?",
        [eventId],
        function (err, bookResult) {
          if (err)
            return res.render("error.ejs", {
              status: 500,
              message: "Database error fetching booking data",
            });

          // Total Tickets remaining if bookings exist
          const updatedStandardTicket =
            parseInt(result.standard_capacity) -
            (bookResult.standard_sold || 0);

          const updatedConcessionTicket =
            parseInt(result.concession_capacity) -
            (bookResult.concession_sold || 0);

          return res.render("event-booking.ejs", {
            event: formattedEvent,
            standard_ticket: updatedStandardTicket,
            concession_ticket: updatedConcessionTicket,
            siteId: id,
          });
        },
      );
    },
  );
});

/**
 * @desc Handle the logic for booking form page (inserting to database)
 */
router.post("/:id/event/:eventId", validateBookingForm, function (req, res) {
  const { id, eventId } = req.params;

  // Sanitize input
  req.body.name = req.sanitize(req.body.name);

  const { name, standard_qty, concession_qty } = req.body;

  // Validate any errors
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    const error = errors.array()[0].msg;
    return res.render("error", {
      status: 400,
      message: error,
      backLink: `/attendee/${id}/event/${eventId}`,
    });
  }

  // Business Logic

  // Query the event details
  db.get(
    "SELECT * FROM events WHERE id = ?",
    [eventId],
    function (err, result) {
      if (err)
        return res.render("error.ejs", {
          status: 500,
          message: "Database error fetching event data",
          backLink: `/attendee/${id}/event/${eventId}`,
        });

      // Get the total amount of tickets booked
      db.get(
        "SELECT COALESCE(SUM(standard_qty),0) AS standard_sold, COALESCE(SUM(concession_qty),0) AS concession_sold FROM bookings WHERE event_id = ?",
        [eventId],
        function (err, bookingResult) {
          if (err)
            return res.render("error.ejs", {
              status: 500,
              message: "Database error fetching booking data",
              backLink: `/attendee/${id}/event/${eventId}`,
            });

          // Total amount of tickets left after booking
          const updatedStandardTicket =
            parseInt(result.standard_capacity) -
            (bookingResult.standard_sold || 0);

          const updatedConcessionTicket =
            parseInt(result.concession_capacity) -
            (bookingResult.concession_sold || 0);

          // Check if the booking quantity exceeds the maximum ticket available
          if (parseInt(standard_qty) > updatedStandardTicket) {
            return res.render("error.ejs", {
              status: 400,
              message: `The requested standard tickets exceed the live available room size (${updatedStandardTicket} left).`,
              backLink: `/attendee/${id}/event/${eventId}`,
            });
          }

          if (parseInt(concession_qty) > updatedConcessionTicket) {
            return res.render("error.ejs", {
              status: 400,
              message: `The requested concession tickets exceed the live available room size (${updatedConcessionTicket} left).`,
              backLink: `/attendee/${id}/event/${eventId}`,
            });
          }

          // Get current time
          const currentDate = new Date().toISOString();

          // Calculate total cost of the tickets
          const totalAmount =
            result.standard_price * parseInt(standard_qty) +
            result.concession_price * parseInt(concession_qty);

          // Create a booking and insert to the database
          db.run(
            "INSERT INTO bookings (event_id, date, attendee_name, standard_qty, concession_qty, total_amount) VALUES (?,?,?,?,?,?)",
            [
              eventId,
              currentDate,
              name,
              parseInt(standard_qty),
              parseInt(concession_qty),
              totalAmount,
            ],

            function (err, insertResult) {
              if (err) {
                console.log(err);
                return res.render("error.ejs", {
                  status: 500,
                  message: "Database error inserting booking data",
                  backLink: `/attendee/${id}/event/${eventId}`,
                });
              }

              return res.render("success", {
                message: "Event booked sucessfully",
                backLink: `/attendee/${id}/`,
              });
            },
          );
        },
      );
    },
  );
});

/**
 * @desc Display a specific event participants
 */
router.get("/:id/event/:eventId/participant", function (req, res) {
  const { id, eventId } = req.params;

  // Get the event detail
  db.get(
    "SELECT * FROM events WHERE id = ?",
    [eventId],
    function (err, result) {
      if (err)
        return res.render("error.ejs", {
          status: 500,
          message: "Database error fetching event data",
          backLink: `/attendee/${id}/event`,
        });

      // Get all of the bookings made for the event
      db.all(
        "SELECT * FROM bookings WHERE event_id = ?",
        [eventId],
        function (err, bookingResult) {
          if (err) {
            console.log(err);
            return res.render("error.ejs", {
              status: 500,
              message: "Database error fetching booking data",
              backLink: `/attendee/${id}/event`,
            });
          }

          const displayOptions = {
            day: "numeric",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
          };

          //  Format Bookings & Event Date
          const formattedBookings = bookingResult.map((booking) => {
            return {
              ...booking,
              // Convert to human-readable time format
              date: booking.date
                ? new Date(booking.date).toLocaleDateString(
                    "en-GB",
                    displayOptions,
                  )
                : "Not Scheduled",
            };
          });

          // Format event date
          const formattedEvent = {
            ...result,
            screening_date: result.screening_date
              ? new Date(result.screening_date).toLocaleDateString(
                  "en-GB",
                  displayOptions,
                )
              : "Not Scheduled",
          };

          return res.render("event-participants.ejs", {
            bookings: formattedBookings,
            event: formattedEvent,
            siteId: id,
          });
        },
      );
    },
  );
});

module.exports = router;
