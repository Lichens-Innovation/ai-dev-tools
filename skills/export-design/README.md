# export-design

Exports the designed pages and their scenarios as a static site you can host for your colleagues. Only you can start it.

```
/export-design
```

It writes `design-export/` at the root of the project: the studio's **Play** mode on its own, as plain files. Colleagues get the pages full screen, links that switch pages, the [scenarios](../to-scenarios/README.md) and light/dark. Each page has its own link to share, such as `#/costs`. The folder is generated, so the skill adds it to `.gitignore`.

**Left out**: Inspect, the palette, the wireframes, the requirements, the stack, the alternate versions and the comments in the pages. For each screen it takes the proposal (A), else the reference.

**Before you share it**, the skill lists the sample data that looks real (people, clients, account numbers) and lets you decide.

**Look at it** with a web server; opening the file directly does not work:

```
python3 -m http.server 8080 --bind 127.0.0.1 -d design-export
```

**Host it** anywhere that serves files. It never uploads anything itself. Three things to know:

- The login must protect every file, not only `index.html`. On AWS, S3 and CloudFront have no Entra ID login of their own: check it in a Lambda@Edge function, or put an Application Load Balancer with OIDC in front of a container that serves the files.
- Pages are shown in frames of the same site, so allow it: `X-Frame-Options: SAMEORIGIN`, not `DENY`.
- It is a snapshot. After a design change, export and upload again, and remove the old files (`aws s3 sync --delete`).

It needs the local backend, and a studio image that has the export (`/open-design-studio rebuild` after an update).
