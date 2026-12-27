---
title: The seven-line Express API I forked as a starting point
date: 2026-12-27
tags:
  - nodejs
  - express
  - api
  - starter
summary: A short look at starter-express-api, a minimal Express server that I forked from Cyclic's template. It is not my own code, and this post is about what it teaches rather than what I built.
repo: https://github.com/Aravind-Murugan/starter-express-api
draft: false
---

Not every repository in my account is something I wrote. [starter-express-api](https://github.com/Aravind-Murugan/starter-express-api)
is a **fork** of Cyclic's public starter template (`cyclic-software/starter-express-api`, as its
`package.json` and GitHub both show). I forked it on 29 April 2023, and the mail API I started the day
after has its own post on this blog. The code below is the template's, not mine, so this is a post
about reading it, not about building it.

## The whole server

`index.js` is seven lines:

```js
const express = require('express')
const app = express()
app.all('/', (req, res) => {
    console.log("Just got a request!")
    res.send('Yo!')
})
app.listen(process.env.PORT || 3000)
```

Going through it:

- `express()` creates the application.
- `app.all('/', ...)` registers one handler for the path `/`, and `all` means it answers every HTTP
  method there (`GET`, `POST` and the rest). It logs a line and replies with the text `Yo!`.
- `app.listen(process.env.PORT || 3000)` starts the server on the port the hosting platform provides
  through `PORT`, or on `3000` when that variable is not set, for example on a laptop.

The README says the server "responds to any request". Strictly, it answers any request **to `/`**. Any
other path, such as `/health`, falls through to Express's built-in `404` page.

## The rest of the repository

| File | What it holds |
| --- | --- |
| `package.json` | Name `starter-express-api`, version `1.0.0`, licence `ISC`, one dependency (`express` at `^4.17.1`) and one script, `start`, which runs `node index.js`. |
| `package-lock.json` | The resolved dependency tree, so installs are repeatable. |
| `README.md` | A short description and a "Deploy to Cyclic" button. |
| `.gitignore` | A single entry, `node_modules`. |

Unlike my React repository for AWS App Runner, this one keeps its lock file in git.

> **Inferred, please review.** The README's button sends you to Cyclic, the hosting service the
> template was made for. I have not checked whether that service is still available, so verify it
> before relying on the button. Any host that sets `PORT` and runs `npm start` should be able to run
> this server.

## Running it locally

```bash
npm install
npm start
```

Then open `http://localhost:3000` and the page should show `Yo!`. I have not run it for this post, but
nothing in the code needs more than Node and `npm install`.

## Why keep a repository like this

A starter this small is a useful reference point. It shows the minimum an Express service needs: one
route and a `listen` call that respects `PORT`. When I compare it with the larger mailer I built next,
the differences are easy to see, because the mailer adds JSON parsing, CORS, routing in separate
files, environment variables and a controller on top of exactly this skeleton.

If I wanted to extend it, the first two additions I would make are these (suggestions, not changes
already in the repo):

- a `/health` route that returns a small JSON status, so a platform can check the service;
- `app.use(express.json())` before the routes, so the server can read JSON request bodies.
