# Frontend

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 22.3.0.

## Design

The default design is a responsive interpretation of the legacy `header.jsp` and `footer.jsp`:
a steel-blue conference banner, navigation strip, organiser contact, and corga attribution.
Conference names, host, venue, dates, fees, and the contact address come from the backend's
`corga.conference.*` and `corga.mail.administrator` configuration, not hard-coded demo text.

### Customise a deployment

- **Colours, fonts, width, header/footer styling:** edit `public/theme.css`. This is a plain
  stylesheet copied unchanged to `dist/frontend/browser/theme.css`; no Sass or Angular knowledge
  is needed. Its CSS variables also theme Material buttons, fields, cards, and tables.
- **Your logo/banner:** place images in `public/` alongside `theme.css` and set
  `--corga-logo-display: block; --corga-logo-image: url('./logo.svg');` and/or
  `--corga-banner-image: url('./banner.jpg');`. Images are decorative; keep the visible
  conference name/host as accessible text. Adjust `--corga-banner-text` for contrast.
  Hide the default ornament with `.conference-emblem { display: none; }`.
- **Corga identity:** `public/corga-logo.jpg` and `corga-powered-by.png` reuse the
  original logos. `public/favicon.svg` is a clean vector redraw of the legacy icon
  with transparent padding and smooth edges. Browsers prefer the SVG; `favicon.ico`
  contains 16, 32, 48, and 64 pixel PNG versions as a fallback.
  The header and footer reference these separately from the optional organiser logo.
  Replace these files using the same names to change the images without editing templates.
  Update both favicon formats when supplying your own icon.
- **Replace the template:** edit `src/app/shared/site-header/header.html` and
  `src/app/shared/site-footer/footer.html`, the Angular
  equivalents of the old JSP includes. Both receive `conference()`; header navigation and
  login/logout bindings live in `site-header.ts`. Keep the main navigation, logout action,
  and the skip link/content target in `src/app/shell/app.html`. Rebuild after changing HTML.
- **Home page:** `src/app/pages/home/home.html` and `home.scss` are independent of the shared layout.
  Application form/table styles live in `src/styles.css`, and Material tokens in
  `src/material-theme.scss`.

For **branding changes without rebuilding the JAR**, put a copy of `theme.css` and your
images in an external directory, for example `C:\corga-site\`, and launch Spring Boot with:

```powershell
java -jar backend\target\corga-backend-3.0.0-SNAPSHOT.jar --spring.web.resources.static-locations=file:C:/corga-site/,classpath:/static/
```

The trailing slash is required on the file URL. The external directory is searched first;
keep `classpath:/static/` so the bundled Angular app is still served. Only put public files
there. On other platforms use an absolute file URL such as `file:/opt/corga-site/`.
Reload the browser after editing the stylesheet (a hard reload may be needed for cached files).
Angular templates are compiled, so replacing HTML requires `npm run build` and repackaging.

## Paper submission

For new paper submissions, **Generate password** fills both password fields with a
cryptographically random eight-character password, displays it for one minute, and
copies it to the clipboard. Generating again restarts the visibility timer. Browsers
generally require HTTPS or localhost for clipboard access; if copying fails, the page
reports the error and the password remains available to copy manually.
Each password field also has its own visibility toggle, so it can be revealed or hidden
manually, including after the one-minute automatic masking.

The **Upload paper \*** field accepts a file through the chooser or drag and drop and
displays the selected filename. A paper file is required for new submissions; replacing
the current file remains optional when updating an existing submission.

## Programme publisher

The status stays on the left, with one action button on the right: **Publish** when
the programme is unpublished, or **Unpublish** when it is published. The action is
disabled until the current programme has loaded.
The status reflects whether a public snapshot exists. Editing the draft does not
unpublish or change that snapshot. Unpublish to remove it from the public programme
page, then publish again when the updated draft is ready.

### Live updates

The public programme and publisher status update automatically across tabs and browsers
using server-sent events at `/api/events`. RxJS subscribes to change notifications and
reloads the relevant data; the publisher refreshes status only, so in-progress draft
inputs are not overwritten. Connections are shared within a tab, closed when unused,
and reconnect automatically. Reconnection reloads the latest state to recover missed
changes. Connection and refresh failures are reported rather than shown as unpublication.

The reusable `LiveUpdates.watch(resource)` stream provides the initial load and subsequent
invalidations; `refresh(resource)` triggers a local retry. New reactive read-only views can
combine it with `switchMap` and `takeUntilDestroyed`. Only programme publication is wired
up so far; other pages are not automatically refreshed.

Reverse proxies must allow streaming responses on `/api/events` without buffering.
The server sends heartbeat comments every 25 seconds. Notifications contain only the
public resource name, not programme drafts or other private data.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Each Angular component has its own folder containing its TypeScript class, external HTML
template, and SCSS stylesheet:

- `src/app/pages/` contains routed pages, with administration pages under `pages/admin/`
  (for example, `pages/admin/papers/papers.ts`, `.html`, and `.scss`).
- `src/app/shared/` contains reusable sub-components, including the header and footer.
- `src/app/shell/` contains the root application component.

All application component selectors use the `corga-` prefix. The CLI defaults preserve
this prefix, component folders, separate templates, and SCSS stylesheets
for newly generated components. Generate pages under `pages/` and reusable components
under `shared/`, for example `ng generate component pages/my-page`.
Header/footer branding rules remain in `public/theme.css` so deployments can override
them without rebuilding; their component SCSS files are available for application styles.

Use `<corga-info-box>Message text</corga-info-box>` for persistent informational notices
and success messages, importing `InfoBox` from
`src/app/shared/info-box/info-box`. It provides the
shared info icon, themed box, and accessible status announcement. Keep transient
action feedback in the existing Material snackbars.

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
