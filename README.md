APOD Email
========
This project provides a mechanism to distribute the Astronomy Picture of the Day (APOD) via email.

[![CI](https://github.com/gtracy/APODEmail-node/actions/workflows/ci.yaml/badge.svg)](https://github.com/gtracy/APODEmail-node/actions/workflows/ci.yaml)
[![CodeQL](https://github.com/gtracy/APODEmail-node/actions/workflows/github-code-scanning/codeql/badge.svg)](https://github.com/gtracy/APODEmail-node/actions/workflows/github-code-scanning/codeql)
[![Deploy Production](https://github.com/gtracy/APODEmail-node/actions/workflows/deploy.yaml/badge.svg)](https://github.com/gtracy/APODEmail-node/actions/workflows/deploy.yaml)

The app is currently deployed on Google App Engine.

Interested in signing up for the email list? Go here...

https://apodemail.org

Deployment
----------

The app (`app.yaml`) is deployed to Google App Engine by the
`Deploy Production` workflow (`.github/workflows/deploy.yaml`) whenever a
release tag is pushed (or the workflow is run manually with a tag).

Cron schedules (`cron.yaml`) are deployed separately, because
`deploy-appengine` only deploys `app.yaml` by default:

- The `Deploy Production` workflow also runs `gcloud app deploy cron.yaml`
  after deploying the app on a tag release.
- The `Deploy Cron` workflow (`.github/workflows/deploy-cron.yaml`) runs
  `gcloud app deploy cron.yaml` whenever `cron.yaml` changes on `main`
  (and can be run manually), so a cron-only change does not need a tag.

Both workflows run the `CI` workflow (`.github/workflows/ci.yaml`) first
and only deploy if all test suites pass. Both also authenticate with the
`GCP_SA_KEY` secret; that service account needs App Engine / Cloud
Scheduler deploy permissions (e.g. `roles/appengine.appAdmin` or
`roles/cloudscheduler.admin`) for the cron deploy step to succeed.

### Manually deploying cron.yaml

From the repo root, with the [Google Cloud CLI](https://cloud.google.com/sdk/docs/install)
installed and authenticated:

```sh
gcloud config set project <GCP_PROJECT_ID>
gcloud app deploy cron.yaml
```

Do not pass `--version` or `--promote` when deploying `cron.yaml`
standalone; this replaces the live App Engine cron / Cloud Scheduler jobs
with the contents of `cron.yaml`.

Verify the live jobs in the Cloud Console (App Engine → Cron Jobs) or with:

```sh
gcloud scheduler jobs list --location=<APP_ENGINE_REGION>
```

and confirm the expected `/dailyemail/...` jobs and schedules are listed.

