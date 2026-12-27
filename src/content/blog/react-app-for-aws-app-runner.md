---
title: A React app for AWS App Runner, and what the repository really contains
date: 2026-12-27
tags:
  - aws
  - app-runner
  - react
  - docker
summary: What my AWS-App-Runner-React-NodeJS-App repository holds and what it leaves out, plus a suggested container route to AWS App Runner. Anything not found in the repo is marked as inferred.
repo: https://github.com/Aravind-Murugan/AWS-App-Runner-React-NodeJS-App
draft: false
---

[AWS-App-Runner-React-NodeJS-App](https://github.com/Aravind-Murugan/AWS-App-Runner-React-NodeJS-App)
is one of my older practice repositories (GitHub shows it was created in March 2023). The
name promises App Runner, React and Node. Before describing how to deploy it, I re-read every file, and
the honest summary is that the repository is a small front-end shell and the deployment story lives
outside it.

> **Inferred, please review.** Anything in a block like this one is *not* taken from the repository.
> It is a suggested approach that I have not run against this code.

## What is in the repository

It is an unmodified [Create React App](https://create-react-app.dev/) project:

| File | What it contains |
| --- | --- |
| `package.json` | Name `demo`, version `0.1.0`, `react` and `react-dom` at `^18.2.0`, `react-scripts` `5.0.1`. Scripts: `start`, `build`, `test`, `eject`. |
| `src/App.js` | The stock spinning-logo screen with its text changed to *"Hello Managed-Services-Team, This is a Docker Image ReactJS Web App..."* and the original "Learn React" link. |
| `public/index.html` | Page title `Docker_Image \| React-App`. |
| `src/App.test.js` | The stock test, which looks for the "learn react" link. |
| `README.md` | The default Create React App README, untouched. |
| `.gitignore` | The default entries plus `package-lock.json` under "Other Files that needs to be ignored". |

`npm run build` turns this into static files in `build/`. There is no server code at all.

## What is not in the repository

- **No Dockerfile or `.dockerignore`.** The page text says "Docker Image", so that was the intent, but
  nothing here builds an image.
- **No backend.** "NodeJS" in the name refers to the tooling Create React App runs on, not an Express
  or other server.
- **No App Runner configuration**, such as an `apprunner.yaml`, and no CI workflow.
- **No lock file.** Because `package-lock.json` is ignored, two installs can resolve different
  dependency versions.
- **No testing packages.** `App.test.js` imports `@testing-library/react` and `src/setupTests.js`
  imports `@testing-library/jest-dom`, but neither is listed in `package.json`. I have not run
  `npm test`, but I would expect it to fail until those packages are installed.

## Getting it onto AWS App Runner

App Runner can run a container image pulled from Amazon ECR. For a static React build, the simple
route is to serve the build output with a small web server inside the container.

> **Inferred, please review.** The Dockerfile below is a suggestion, not a file from the repo. I chose
> `node:18-alpine` to match the React 18 and `react-scripts` 5 era, and `npm install` rather than
> `npm ci` because the repo has no lock file.

```dockerfile
# --- build stage: compile the React app ---
FROM node:18-alpine AS build
WORKDIR /app
COPY package.json ./
RUN npm install
COPY . .
RUN npm run build

# --- run stage: serve the static files ---
FROM nginx:alpine
COPY --from=build /app/build /usr/share/nginx/html
EXPOSE 80
```

> **Inferred, please review.** These are the usual ECR and App Runner steps, not verified against this
> repository. Replace the placeholders with your own account ID and region.

1. **Build and try the image locally.**

   ```bash
   docker build -t react-app-runner-demo .
   docker run --rm -p 8080:80 react-app-runner-demo
   ```

   Open `http://localhost:8080` and check that the "Hello Managed-Services-Team" page appears.

2. **Create an ECR repository and push the image.**

   ```bash
   aws ecr create-repository --repository-name react-app-runner-demo --region <region>
   aws ecr get-login-password --region <region> | docker login --username AWS --password-stdin <account-id>.dkr.ecr.<region>.amazonaws.com
   docker tag react-app-runner-demo:latest <account-id>.dkr.ecr.<region>.amazonaws.com/react-app-runner-demo:latest
   docker push <account-id>.dkr.ecr.<region>.amazonaws.com/react-app-runner-demo:latest
   ```

3. **Create the App Runner service.** In the console choose *Container registry* as the source, pick
   the image from ECR and set the **port to 80** to match the nginx container. A private ECR
   repository also needs an access role that lets App Runner pull the image.

4. **Open the default domain** App Runner assigns and confirm the page loads.

## Tidying the repository

These follow directly from the gaps above. They are suggestions, not work that has been done:

- Commit the Dockerfile and a `.dockerignore` so the image can be rebuilt from the repo alone.
- Stop ignoring `package-lock.json`, then switch the Dockerfile to `npm ci`.
- Add the two `@testing-library` packages to `package.json`, or remove the test.
- Replace the default README and the stock page text with a description of what the project is for.
