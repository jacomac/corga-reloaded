# Customising and branding

corga's conference-specific text is supplied by the backend, while colours, logos, and layout are controlled by the
Angular frontend. You can either rebuild the JAR after changing the frontend, or override the theme and images on a
running deployment.

## Set event information

Configure these `corga.conference.*` values in `backend/src/main/resources/application.yml` for a local build, or
set the corresponding `CORGA_CONFERENCE_*` environment variables on the deployed server:

- `name`, `organizing-institution`, `place`, and `time`
- `deadline-for-paper-submissions`, `deadline-for-reviews`, and `notification-of-acceptance`
- `registration-fee` and `registration-fee-student`
- `payment-methods` and `registration-options`

Also set `corga.mail.administrator` and `corga.mail.organizer` (or `CORGA_MAIL_ADMINISTRATOR` and
`CORGA_MAIL_ORGANIZER`). The administrator address is used as the sender/contact in generated messages and the
organizer address receives notifications about submissions and registrations. Configure SMTP for actual delivery;
otherwise messages are written to the application log.

These settings populate the home page, registration form, programme heading, invoice PDF, and generated emails.
Set `deadline-for-paper-submissions` as an ISO date (`yyyy-MM-dd`); paper submissions and updates remain open
through that date and are rejected starting the following day.

## Change colours, fonts, and imagery

Edit `frontend/public/theme.css`. It is a plain CSS file with variables for the colour palette, fonts, page width,
and shared header/footer styling. Angular copies it to the built site's public root.

To supply event imagery, place public files such as `logo.svg` and `banner.jpg` in `frontend/public/` and set the
theme variables there:

```css
:root {
  --corga-logo-display: block;
  --corga-logo-image: url('./logo.svg');
  --corga-banner-image: url('./banner.jpg');
}
```

Use the existing theme as the source for variable names and available layout selectors. Keep the conference name
and host visible as text for accessibility, and ensure the banner text remains legible against your image. The
optional organiser logo is separate from the Corga attribution. To replace Corga's image assets, replace
`frontend/public/corga-logo.jpg`, `frontend/public/corga-powered-by.png`, and both favicon formats
(`favicon.svg` and `favicon.ico`) as applicable.

Build and package the changed frontend:

```sh
cd frontend
npm ci
npm run build
cd ../backend
mvn package
```

Deploy the newly built JAR and restart the service. Run commands from the repository root as shown in the
[deployment guide](deployment.md) if you need the full build steps.

## Override the theme without rebuilding

For quick branding updates on a deployed JAR, place `theme.css` and its images in an external public directory.
Keep the relative paths between the CSS and its images the same. For example:

```text
/opt/corga-site/
  theme.css
  logo.svg
  banner.jpg
```

Launch Spring Boot with the external directory first and the bundled resources second:

```sh
java -jar /opt/corga/corga.jar \
  --spring.web.resources.static-locations=file:/opt/corga-site/,classpath:/static/
```

The trailing slash on the `file:` URL is required. Keep `classpath:/static/` so the Angular application and its
other bundled assets remain available. Only put public files in this directory; never place uploads, backups, or
credentials there. A browser refresh (sometimes a hard refresh) may be needed after updating CSS or imagery.

## Replace shared templates

For structural changes, edit:

- `frontend/src/app/shared/site-header/header.html`
- `frontend/src/app/shared/site-footer/footer.html`

The header navigation and login/logout behavior are implemented in `site-header.ts`; preserve those bindings and
the accessible skip link/content target in `frontend/src/app/shell/app.html`. The home page is separate:
`frontend/src/app/pages/home/home.html` and `home.scss`. Rebuild and repackage the JAR after changing Angular
templates; unlike `theme.css`, compiled templates cannot be overridden by the external static directory.

For more frontend-specific details, see the [frontend README](../frontend/README.md#customise-a-deployment).
