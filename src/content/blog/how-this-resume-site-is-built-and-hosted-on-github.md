---
title: How this resume site is built and hosted on GitHub
date: 2026-12-27
tags:
  - github
  - github-actions
  - github-pages
  - react
  - vite
  - mermaid
summary: The site you are reading has no server of my own. GitHub stores the code, GitHub Actions builds it, GitHub Pages serves it, and an /admin page edits it. Here is the whole pipeline, drawn out.
repo: https://github.com/Aravind-Murugan/aravind-web-resume
draft: false
---

This site, resume and blog included, runs without a server that I look after. GitHub keeps the code, a GitHub
Actions workflow builds it, and GitHub Pages serves the result. Even the page I use to write posts is a static page
that talks to GitHub. This post walks through how the pieces fit, using the repository's own workflow file as the
source of truth.

## What the site is made of

- **React and Vite.** It is a single-page app with `react-router-dom`, ported from the BootstrapMade *MyResume*
  template. The template's stylesheet is kept exactly as it shipped, and my own changes live in separate CSS files.
- **Content in files, not in components.** Text, resume entries, skills and services are JSON files under
  `src/content/`, and every blog post is a Markdown file under `src/content/blog/`.
- **Posts are compiled at build time.** A small Vite plugin reads the Markdown files, leaves out any marked
  `draft: true`, and hands the rest to the app, so unfinished posts never reach the public JavaScript.

## The big picture

```mermaid
flowchart TD
    accTitle: How the site is hosted on GitHub
    accDescr: The site owner pushes to the repository, or commits through the Contents API from the admin page. A push to main starts the GitHub Actions workflow. Its build job makes a Pages artifact, its deploy job publishes it to GitHub Pages, and GitHub Pages serves the site to visitors.
    owner["Site owner"]
    visitor["Visitor<br/>any web browser"]

    subgraph github["GitHub"]
        repo["Repository<br/>main branch: source and content"]

        subgraph actions["GitHub Actions: deploy.yml"]
            build["Build job<br/>ubuntu-latest, Node 24"]
            deploy["Deploy job<br/>github-pages environment"]
        end

        pages["GitHub Pages<br/>static hosting"]
    end

    owner -- "git push, or /admin through the Contents API" --> repo
    repo -- "push to main starts the workflow" --> build
    build -- "Pages artifact" --> deploy
    deploy --> pages
    pages -- "serves the site" --> visitor
```

The rule that makes everything simple is that **every push to `main` deploys the site**. A change I push from my
terminal and a change I save from the `/admin` page take exactly the same path. The workflow can also be started by hand
from the repository's Actions tab.

## Inside the deploy workflow

```mermaid
flowchart TD
    accTitle: Steps of the Deploy to GitHub Pages workflow
    accDescr: A push to main or a manual run starts the build job. It checks out the code, sets up Node.js, works out the site address, installs and builds, adds a 404 page and uploads the site. The deploy job then publishes the upload to GitHub Pages.
    trigger["Trigger<br/>push to main, or a manual run"]

    subgraph build["Build job on ubuntu-latest"]
        checkout["Check out the repository<br/>actions/checkout@v7"]
        node["Set up Node.js 24<br/>actions/setup-node@v7, npm cache"]
        address["Work out the site address<br/>sets VITE_BASE and the VITE_GH values"]
        install["Install and build<br/>npm ci, then npm run build"]
        notfound["Add 404.html<br/>copy of index.html for deep links"]
        upload["Upload the site<br/>upload-pages-artifact@v5, dist folder"]
        checkout --> node --> address --> install --> notfound --> upload
    end

    deployjob["Deploy job, github-pages environment<br/>actions/deploy-pages@v5"]
    live["Live site on GitHub Pages"]

    trigger --> build
    upload --> deployjob --> live
```

A few details in that file are worth explaining:

- **Two jobs.** The build job produces the site as an artifact, and a separate deploy job publishes it. Only the deploy
  job runs in the `github-pages` environment.
- **Least privilege.** The workflow asks for `contents: read`, `pages: write` and `id-token: write`, and nothing else.
- **One deploy at a time.** A concurrency group makes a newer run wait for the running one instead of cancelling it,
  which matters because saving several files from `/admin` makes several commits in a row.
- **The site address is worked out, not typed in.** A project site is served from `/<repository-name>/`, while a
  repository named `<user>.github.io` is served from the root. One step reads the repository name and sets `VITE_BASE`
  to match, and also tells the app its own owner, repository and branch so `/admin` knows where to commit. The values
  come from GitHub's context through `env:` and are checked against a strict pattern before use, never pasted into the
  script text, so a strange repository or branch name cannot inject a command.
- **A `404.html` copy of `index.html`.** GitHub Pages serves `404.html` for paths it does not know, which lets the
  single-page app open an address such as a blog post directly.

## Editing without a laptop: the /admin page

A static site has no back end, so the `/admin` page does its work in the browser and talks straight to GitHub's API:

- I sign in with a **fine-grained personal access token** limited to this one repository, with *Contents* set to read
  and write. The token stays in my browser, and the production page carries a Content-Security-Policy that only lets it
  connect to its own origin and `api.github.com`.
- Saving writes files into `src/content/` (and uploaded pictures into `public/img/`) as commits on `main`. Each write
  carries the file's current `sha`, so if the file changed on GitHub in the meantime, GitHub refuses the write and I am
  asked to reload instead of overwriting someone else's change.
- Every commit is a push, so every save starts the workflow above. The page then follows the run through the Actions
  API until it finishes.

## The one-time setup

The workflow does nothing useful until Pages is told to use it: in the repository, open **Settings, then Pages**, and
under **Build and deployment** set the source to **GitHub Actions**. On a free GitHub account, Pages also needs the
repository to be public. After that, nothing else needs configuring.

## Limits worth knowing

- **The contact form cannot send mail by itself.** Pages is static, so the form opens the visitor's email app with the
  message filled in.
- **Deep links answer with an HTTP 404 status.** The `404.html` trick makes them work in a browser, but Pages still
  reports a 404 code underneath.
- **Everything is public.** A draft post is hidden from the website, but its Markdown is still in the repository.

## How the diagrams on this page are drawn

Both diagrams are [Mermaid](https://mermaid.js.org) text inside this post's Markdown, and the same text sits in the
repository's README, where GitHub draws it natively. On this site the browser draws them: the Mermaid library is only
downloaded when a post contains a diagram, and the pictures are redrawn in the right colours when you switch between the
light and dark theme. The "Source repository" link at the top of this post goes to all of it.
