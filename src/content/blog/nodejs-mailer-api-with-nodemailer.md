---
title: A small Node.js mail API with Express and Nodemailer, and how I would harden it
date: 2026-12-27
tags:
  - nodejs
  - express
  - nodemailer
  - api
  - security
summary: A walk through my NodeJS-send-Mail-App repository, an Express API that turns a contact-form POST into an email, followed by an honest review of what it skips (validation, escaping, rate limits, status codes).
repo: https://github.com/Aravind-Murugan/NodeJS-send-Mail-App
draft: false
---

[NodeJS-send-Mail-App](https://github.com/Aravind-Murugan/NodeJS-send-Mail-App) is a tiny back end I
wrote in 2023 for the contact section of an earlier React version of my résumé. The browser sends the
visitor's name, address, subject and message to the API, and the API emails them to me. This post goes
through how it works and then reviews it the way I would review someone else's code, because there is
a fair amount I would change today.

This site does not use that API. Its contact form builds a `mailto:` link instead, so nothing here
describes how this page works.

## The shape of the project

The whole thing is three source files:

| File | Role |
| --- | --- |
| `src/api.js` | Loads `.env`, creates the Express app, adds `express.json()` and `cors()`, mounts the router and starts listening on `PORT`. |
| `src/routes/router.js` | Defines three routes. |
| `src/controllers/controllerSendMail.js` | Builds a Nodemailer transport and sends the message. |

Dependencies are `express`, `cors`, `dotenv` and `nodemailer`, with `nodemon` as a dev dependency. The
scripts are `start` (`node ./src/api.js`) and `Dev:Start` (`nodemon ./src/api.js`).

## The three routes

| Method and path | Response |
| --- | --- |
| `GET /` | The plain text `I am an API Server`. |
| `GET /api/` | JSON with `status: 200` and a short greeting, handy as a check that the server is up. |
| `POST /api/sendMail` | Hands the request to the `sendMail` controller. |

## What the controller does

The controller reads four fields from the JSON body: `subject`, `name`, `mail` and `message`. It
creates a Nodemailer transport for the `gmail` service, authenticated with two environment variables,
`EMAIL` and `PASSWORD`. It then sends one message from that account to a recipient address that is
hard-coded in the file (my own inbox). The subject comes from the request. The body is an HTML snippet
saying the message arrived from the contact-us section, followed by the sender's name, address and
text.

The server also needs a `PORT` variable. A request looks like this (the values are made up):

```bash
curl -X POST "http://localhost:<PORT>/api/sendMail" \
  -H "Content-Type: application/json" \
  -d '{"name":"Test User","mail":"test@example.com","subject":"Hello","message":"Just checking."}'
```

On success the API answers `200` with the Nodemailer result. On failure it answers `401` with the
error.

## Keeping the credentials out of git

The repository's `.gitignore` lists `.env`, `node_modules` and `package-lock.json`. The mail account
and its password therefore live only in a local `.env` file and never in the code, which is the part I
got right. The repository does not include a `.env.example`, so a new reader has to read the
controller to learn that `PORT`, `EMAIL` and `PASSWORD` are needed.

> **Inferred, please review.** Gmail generally rejects a normal account password for SMTP from an
> app and expects an app-specific password with two-step verification turned on. The repository does
> not say which kind of password I used, so check Google's current rules before reusing this design.

## What I would change

Reading it again, the code works for a friendly demo and is too trusting for anything public. These
are the points I would fix, in the order I would do them:

- **The API is open to everyone.** `cors()` is called with no options, so any website can call it, and
  there is no rate limit. Anyone who finds the URL can make my own mail account send me as many
  messages as they like. Restrict CORS to the site's origin, and add a limiter such as
  `express-rate-limit`. CORS only stops other websites' browsers, while the limiter is what slows down
  a script.
- **Nothing is validated.** The controller trusts `Body.name`, `Body.mail`, `Body.message` and
  `Body.subject`. They should be checked for presence, type and length, and the address checked for
  shape.
- **User text goes straight into HTML.** The fields are placed into the HTML template with template
  strings, so a visitor can put markup into the email. Sending plain `text` instead, or escaping the
  values, avoids that.
- **The status codes are misleading.** Both failure paths answer `401`, which means "not
  authorised". A bad request should be `400` and a mail-server failure `502` or `500`.
- **It leaks the raw error.** The `error` object is returned to the caller. Log it on the server and
  send back a short message instead.
- **The `try/catch` does not cover the send.** `transporter.sendMail` is called with a callback, so
  failures arrive in the callback and the surrounding `try/catch` never sees them. Nodemailer returns
  a promise when no callback is given, so `await transporter.sendMail(...)` would let one `catch`
  handle everything.
- **The recipient is hard-coded.** Moving it to an environment variable would let the same code serve
  another inbox.
- **There is no default port.** `PORT` comes only from the environment. A fallback such as
  `process.env.PORT || 3000` is friendlier, and the small Express starter I forked a day earlier (it
  has its own post on this blog) does exactly that.

None of these are exotic. They are the difference between a script that works on my laptop and a
service I would be comfortable leaving on the internet.

## Small housekeeping notes

- The README is partly copied from another project, and one heading still mentions an unrelated
  application name.
- The README's package list shows `express@^4.18.1`, while `package.json` asks for `^4.18.2`.
- There is no test, so none of the points above would be caught automatically.
