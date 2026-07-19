## Coursework Template

### CM2040 Database Networks and the Web

#### Installation requirements

- NodeJS
  - follow the install instructions at https://nodejs.org/en/
  - we recommend using the latest LTS version
- Sqlite3
  - follow the instructions at https://www.tutorialspoint.com/sqlite/sqlite_installation.htm
  - Note that the latest versions of the Mac OS and Linux come with SQLite pre-installed

#### Using this template

This template sets you off in the right direction for your coursework. To get started:

- Run `npm install` from the project directory to install all the node packages.

- Run `npm run build-db` to create the database on Mac or Linux
  or run `npm run build-db-win` to create the database on Windows

- Run `npm run start` to start serving the web app (Access via http://localhost:3000)
- Run `nodemon index.js` to start serving the web app with auto-reload on code changes (Access via http://localhost:3000)

You can also run:
`npm run clean-db` to delete the database on Mac or Linux before rebuilding it for a fresh start
`npm run clean-db-win` to delete the database on Windows before rebuilding it for a fresh start

Please also read the document `Working with this Template.pdf` for further guidance.

Packages Installed:

- express
- sqlite3
- ejs
- express-session
- express-validator
- express-sanitizer
- bcryptjs
- nodemon

### App Description:

Movie Event Manager is a web application that allows users to create and manage movie events. Organisers can register, log in, create, edit, publish, delete events. Organisers can also view a list of all events and see the details of each event. Users can select different sites to view events and can register for events. Users can also log in to view their registered events to see their billing and who are attending.

### Pages

/ - Home page to select to login or register as an organiser or as an attendee

#### Attendee Pages

- /attendee - View which sites to select
- /attendee/:siteId - View events for a specific site
- /attendee/:siteId/event/:eventId - View details of a specific event and booking
- /attendee/:siteId/event/:eventId/participant - View participants and billing of their registered event

#### Organiser Pages

- /organiser/register - Register as an organiser
- /organiser/login - Login as an organiser
- /organiser/logout - Logout as an organiser
- /organiser/site-setting - Edit site settings for the organiser
- /organiser/ - View all events created by the organiser
- /organiser/edit/:eventId - Edit a specific event
- /organiser/publish/:eventId - Publish a specific event
- /organiser/delete/:eventId - Delete a specific event
- /organiser/participants/:eventId - View participants and billing of a specific event

NB. we will ONLY run `npm install`, `npm run build-db`, and `npm run start` . We will NOT install additional packages to run your code and will NOT run additional build scripts. Be careful with any additional node dependencies that you use.
