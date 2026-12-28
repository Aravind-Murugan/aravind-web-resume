# Aravind M: personal web resume

A single-page resume site built with **React (JavaScript), Vite and react-router-dom**, ported from the
BootstrapMade *MyResume* template and published to **GitHub Pages** with GitHub Actions.

- Sections: hero (typed headline), about, stats, resume timeline, skills, services, blog, contact.
- Blog: Markdown posts with tag filters (`/blog`, `/blog/<slug>`). The home page shows the newest posts in a looping
  carousel (it pauses on hover and focus, has a pause button and arrow-key control, and stays still if the visitor
  prefers reduced motion); "View all posts" opens the full list. `blog.latestCount` in `site.json` sets how many
  posts rotate in the carousel.
- Resume PDF: the Resume section has a "Download resume (PDF)" button. The PDF is built in the visitor's browser
  from the same content files (name, contact line, education, experience, skills, extra links; no blog posts), in a
  one-page plain layout (`src/lib/resumePdf.js`, using `pdf-lib`, loaded only when the button is pressed). The phone
  number is included only while `showPhone` is on in `site.json`. Because it reads the content files, an edit made in
  `/admin` shows up in the PDF after the site is redeployed.
- Content lives in data files, not in components: edit `src/content/*.json` and `src/content/blog/*.md`.
- `/admin`: an in-browser editor that commits content changes to GitHub (see [Using /admin](#using-admin)).

## Architecture

The site, its content editor and its hosting all live in this one GitHub repository. There is no server of my own:
GitHub stores the code, GitHub Actions builds it and GitHub Pages serves it.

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

- **Every push to `main` deploys**, including the commits the `/admin` page makes, so editing content and shipping code
  take the same path. The workflow can also be started by hand from the Actions tab (*Run workflow*).
- **Builds and deploys are separate jobs.** The build job produces the site as an artifact; the deploy job, which runs in
  the `github-pages` environment, publishes it.
- **One deploy at a time.** If several pushes arrive together, a newer run waits for the running one instead of cancelling
  it.
- **Least privilege.** The workflow asks only for `contents: read`, `pages: write` and `id-token: write`.

### Inside the deploy workflow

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

## 1. Run it locally

You need Node.js 20.19 or newer (22.12+ or 24 recommended).

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # production build into dist/
npm run preview   # serve the production build locally
npm run lint
```

When developing, `/admin` lets you type the owner, repository and branch yourself. In the deployed site they are fixed
by the workflow. To pre-fill them locally, copy `.env.example` to `.env` (never put a token in it).

## 2. Where the content lives

| File | What it controls |
| --- | --- |
| `src/content/site.json` | Name, typed headline, images, contact details, website address (printed in the resume PDF), social links, About text, stats, section titles, footer |
| `src/content/resume.json` | Summary, education, professional experience (education and experience also go into the downloadable PDF) |
| `src/content/skills.json` | Skill groups (shown as chips, no percentages) |
| `src/content/services.json` | The six service cards |
| `src/content/blog/*.md` | Blog posts: YAML front matter (`title`, `date`, `tags`, `summary`, `repo`, `draft`) then Markdown |
| `src/assets/css/main.css` | The template's stylesheet, **kept exactly as shipped** |
| `src/assets/css/custom.css` | All additions to the styling |
| `src/assets/css/theme.css` | The dark palette (it overrides the template's colour variables when `data-bs-theme="dark"`) |
| `src/assets/css/theme-toggle.css` | The animated sun/moon switch and where it is pinned |
| `src/assets/css/glass.css` | The frosted-glass content boxes and the soft coloured backdrop behind them (both themes) |

### Light and dark theme

The switch is pinned to the top-right corner of the window on every page including `/admin` (beside the menu button on
narrow screens). Until a visitor uses it, the site follows their operating system's light/dark setting; after that their
choice is remembered in their own browser (`localStorage` key `resume-theme`, nothing is sent anywhere). With "reduce
motion" turned on in the operating system, the theme changes instantly instead of animating.

### Glass boxes

The content boxes (stats, skill groups, services, blog cards, contact details and form, blog posts, the page-title bar, the
footer, and the admin cards, save bar and dialog) are frosted glass: a translucent fill, a hairline border and a blur of
whatever is behind them. Glass only shows up over something colourful, so `glass.css` also paints two soft colour washes
behind the page (one per theme, cross-fading when the theme changes) and makes the sections transparent so the washes show
through. The look is driven by the `--glass-*` variables at the top of the file, so you can tune the blur, opacity, radius
and colours there. Browsers without `backdrop-filter`, and visitors who turn on "reduce transparency" in their operating
system, get solid boxes instead.

The theme is the `data-bs-theme` attribute on `<html>`. `public/theme-init.js` sets it before the first paint so dark-mode
visitors never see a white flash. It is a separate file, not an inline script, because the production
Content-Security-Policy only allows scripts from this site. `src/lib/theme.js` keeps it in sync afterwards. To change the
dark colours, edit the variables at the top of `theme.css`.

Posts with `draft: true` are left out of the build, so they never reach the public JavaScript. Markdown is rendered
with `react-markdown` and `remark-gfm`; raw HTML in a post is ignored.

A fenced block tagged `mermaid` in a post is drawn as a diagram (this README's diagrams work the same way on GitHub).
The `mermaid` library is a separate chunk that the browser downloads only when a post that has such a block is opened,
it draws in strict security mode, it follows the light/dark theme, and if it fails the post shows the diagram's source
text instead. The post "How this resume site is built and hosted on GitHub" is an example.

## 3. Create the repository and publish

### Pick the repository name

- **`Aravind-Murugan.github.io`** gives you a site at `https://aravind-murugan.github.io/`.
- **Any other name**, for example `aravind-web-resume`, gives `https://aravind-murugan.github.io/aravind-web-resume/`.

The workflow works out the right base path from the name, so you do not have to change any configuration.
GitHub Pages on a free account needs a **public** repository.

### Push the code

Create an empty repository on GitHub (no README, no licence), then from this folder:

```bash
git init -b main
git add .
git commit -m "Initial commit"
git remote add origin https://github.com/Aravind-Murugan/<repository-name>.git
git push -u origin main
```

If you use the GitHub CLI, first sign in to github.com (`gh auth status` must list `github.com`):

```bash
gh auth login -h github.com
gh repo create Aravind-Murugan/<repository-name> --public --source . --remote origin --push
```

### Switch Pages to GitHub Actions

This is a one-time setting, and **the site will not deploy without it**:

1. Open the repository on GitHub, then **Settings → Pages**.
2. Under **Build and deployment → Source**, choose **GitHub Actions**.
3. Open the **Actions** tab. The *Deploy to GitHub Pages* workflow runs on every push to `main`
   (and can be started by hand with *Run workflow*). When it is green, the site is live.

The workflow (`.github/workflows/deploy.yml`) installs with `npm ci`, builds, copies `index.html` to `404.html`
(so addresses like `/blog/<slug>` open directly), and deploys. It needs only `contents: read`, `pages: write` and
`id-token: write`.

## 4. Using /admin

Open `https://<your-site>/admin` (or `http://localhost:5173/admin` while developing).

### Create a token

1. GitHub → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. Set a short expiry, for example 30 days.
3. **Repository access → Only select repositories →** pick this site's repository.
4. **Repository permissions:** set **Contents** to *Read and write*. Optionally set **Actions** to *Read-only* so the
   page can show the deploy status.
5. Generate the token and paste it into the admin page. GitHub shows it only once.

### What you can do

- Tabs for **Profile & Site**, **Resume**, **Skills**, **Services** and **Blog**.
- Forms with add / remove / reorder for every list. Fields the form does not know about are kept as they are.
- **Image uploads.** *Hero background image*, *Hero portrait* and *Profile image* (Profile & Site tab) are file
  uploads, not text boxes. Only images are accepted: PNG, JPG, WebP, GIF, AVIF or SVG, up to 5 MB. The type is judged
  from the file's content, not its name, so a renamed document is refused; an SVG that contains a script, an event
  handler or embedded HTML is refused too. The picked image is shown as a preview and kept in the page until you press
  **Save & deploy**, which commits it to `public/img/<field>-<8 characters of its hash>.<ext>` (before `site.json`, so
  the site never points at a missing file) and stores that path in `site.json`. A new picture always gets a new file
  name, so browsers never show a stale copy; the previous image file stays in the repository and can be deleted there.
  The portrait can be removed (it is then hidden); the background and the profile image can only be replaced.
- Blog: new posts, edit, delete, a draft switch, and a side-by-side Markdown preview.
- **Save & deploy** shows the files that will change, commits them to `src/content/**` (and the uploaded images to
  `public/img/**`) on the branch with the GitHub Contents API, then follows the deploy run until it finishes.

The page always loads the current files **from GitHub**, not from the version bundled into the site, so you edit
what is really in the repository. Each write includes the file's `sha`; if the file changed on GitHub in the
meantime, GitHub refuses the write and the page asks you to reload instead of overwriting the other change.

### Things to know

- **The token is stored in your browser.** By default it is in `sessionStorage` (this tab only). If you tick
  *Remember me*, it goes to `localStorage` and stays until you sign out. Any script that runs on the site could read it,
  so keep the token narrow (one repository, Contents only, short expiry) and revoke it if a device is lost.
- The token is sent **only to `api.github.com`**. The production build carries a Content-Security-Policy that blocks
  connections to anywhere else, and the site loads no third-party scripts.
- The admin page is public (anyone can open it) but does nothing without a valid token. It is marked `noindex`.
- Saving several files makes **several commits**, and each push starts a deploy. The workflow queues them, so the last
  one wins.
- Files over 1 MB cannot be read through the Contents API, so they cannot be edited here.
- Drafts are hidden from the website, but their Markdown is still in the repository, which is public.
- To change the layout or components you still edit the code and push, as usual.

## 5. Things to personalise before you share the link

- **Profile photo.** `public/img/profile-placeholder.svg` is a generic placeholder. Upload your own photo in `/admin`
  (Profile & Site → Profile image), or add it to `public/img/` and set `profileImage` in `site.json`.
- **Hero background.** `public/img/hero-bg.svg` is a generated image (the template's stock photo of a stranger was not
  reused). Upload your own in `/admin` if you like, or update `heroImage` in `site.json`.
- **Hero portrait.** `public/img/hero-portrait.webp` is a cut-out photo (transparent background) shown at the
  middle-right of the hero, and below the text on screens under 992px. Upload a new one in `/admin` or change
  `heroPortrait` in `site.json`. Leave `heroPortrait` empty (or press *Remove image*) to hide it. A tall photo with a
  transparent background works best; its styling is under "Hero portrait" in `custom.css`.
- **Favicon.** `public/favicon.svg`.
- **Phone number.** It is published in the About, Resume and Contact sections (a tap-to-call `tel:` link in About and
  Contact; a 10-digit number gets the `+91` prefix, a number typed with `+` is used as typed). Set `"showPhone": false`
  in `site.json` (or switch it off in `/admin`) to hide it everywhere.
- **Stats.** The four numbers come from the resume text. Check each is something you are happy to state.
- **Blog posts.** The four posts were written from the files in the repositories they describe. In the App Runner post,
  the Docker and App Runner steps are marked "inferred, please review" because that repository has no Dockerfile. Check
  them, run them if you can, then edit or remove the marked parts.
- **Page title and description for search engines.** `index.html` holds static fallbacks; the home page sets its own
  title at runtime.
- **Custom domain.** Add it under Settings → Pages. If you use one, the base path becomes `/`, which the workflow does
  not detect on its own: set `VITE_BASE` to `/` in the workflow step.
- **Footer credits.** Keep the *BootstrapMade* and *Inbox Forms* links: the template's licence requires them unless you
  buy the Pro version.

## 6. Limitations

- **Contact form.** GitHub Pages is static, so the form opens the visitor's email app with the message filled in (a
  `mailto:` link). It cannot send mail by itself. A form service such as Inbox Forms can replace it later.
- **Deep links return HTTP 404 status.** The `404.html` trick makes `/blog/<slug>` work in a browser, but GitHub Pages
  still answers with a 404 status code, which search engines may treat as an error page.
- **`public/robots.txt`** is only honoured at the root of a domain, so it has no effect on a project site such as
  `/aravind-web-resume/`. The admin page's `noindex` meta tag still applies.
- **Google Fonts** are loaded from Google, as in the original template.

## Credits

Design: [MyResume](https://bootstrapmade.com/free-html-bootstrap-template-my-resume/) by
[BootstrapMade](https://bootstrapmade.com/) (see their [licence](https://bootstrapmade.com/license/)), with
[Inbox Forms](https://inboxforms.com). Built with React, Vite, react-router, Bootstrap, Bootstrap Icons, AOS and Typed.js.
