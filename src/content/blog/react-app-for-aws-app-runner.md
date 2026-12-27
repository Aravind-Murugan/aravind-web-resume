---
title: A React starter for AWS App Runner, and what is really in the repo
date: 2026-12-27
tags:
  - aws
  - app-runner
  - react
  - docker
summary: What the AWS-App-Runner-React-NodeJS-App repository contains, what it does not, and how it could be taken to AWS App Runner. Steps that are inferred rather than found in the repo are marked for review.
repo: https://github.com/Aravind-Murugan/AWS-App-Runner-React-NodeJS-App
draft: false
---

This post is about my repository
[AWS-App-Runner-React-NodeJS-App](https://github.com/Aravind-Murugan/AWS-App-Runner-React-NodeJS-App).
Before describing how to run it on AWS App Runner, it is worth being clear about what the repository
actually holds, because the name suggests more than the code does.

> **Inferred, please review.** Anything under a block like this one is *not* taken from the
> repository. It is a suggested approach that has not been run against this code.

## What is in the repository

The repo has a single commit (March 2023, "first commit...") on the `main` branch. It is an unmodified
[Create React App](https://create-react-app.dev/) project:

| Item | What it contains |
| --- | --- |
| `package.json` | Project name `demo`, React `^18.2.0`, React DOM `^18.2.0` and `react-scripts` `5.0.1`. Scripts: `start`, `build`, `test`, `eject`. |
| `src/App.js` | The stock Create React App screen with the spinning logo. The text reads: *"Hello Managed-Services-Team, This is a Docker Image ReactJS Web App..."* plus a "Learn React" link. |
| `public/index.html` | Page title `Docker_Image \| React-App`. |
| `src/App.test.js` | The stock test, which looks for the "learn react" link. It imports `@testing-library/react`, which is not listed in `package.json`. |
| `README.md` | The default Create React App README, unchanged. |
| `.gitignore` | The default Create React App entries, plus `package-lock.json` under "Other Files that needs to be ignored". |

So the app is a front-end only React build. `npm run build` produces static files in `build/`.

## What is not in the repository

- **No Dockerfile** and no `.dockerignore`. The "Docker Image" wording in the page text describes the
  intent, but nothing in the repo builds an image.
- **No backend.** There is no Express (or any other) server code. The "NodeJS" in the repo name is
  only the build tooling that Create React App uses.
- **No App Runner configuration** such as an `apprunner.yaml`, and no CI workflow.
- **No lock file.** Because `package-lock.json` is git-ignored, two installs can resolve different
  dependency versions.

## Getting it onto AWS App Runner

App Runner can run a container image from Amazon ECR, so the simplest route for a static React build
is to put the build output behind a small web server in a container.

> **Inferred, please review.** The Dockerfile below is a suggestion, not a file from the repo. I chose
> `node:18-alpine` to match the React 18 / `react-scripts` 5 era of the project, and `npm install`
> rather than `npm ci` because the repo has no lock file.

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

> **Inferred, please review.** The steps below are the usual ECR + App Runner flow and have not been
> verified against this repository. Replace the placeholders with your own account ID and region.

1. **Build and test the image locally.**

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

3. **Create the App Runner service.** In the App Runner console choose *Container registry* as the
   source, pick the image from ECR, and set the **port to 80** so it matches the nginx container.
   For a private ECR repository App Runner also needs an access role that can pull the image.

4. **Open the default domain** that App Runner gives the service and confirm the page loads.

## Next steps for the repo

These follow directly from what is missing, and are suggestions rather than things already done:

- Commit the Dockerfile and a `.dockerignore` so the image can be reproduced from the repo.
- Stop ignoring `package-lock.json` and switch the Dockerfile to `npm ci`.
- Add `@testing-library/react` to `package.json`, or remove `App.test.js`.
- Replace the default README and the stock page text with a description of the project.
