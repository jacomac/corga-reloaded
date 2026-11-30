# corga – conference organizer (Angular + Spring Boot)

Migration of the original JSP/servlet *corga* to:

- `backend/` – Spring Boot 3.5 / Java 21 REST service (JdbcTemplate, **unchanged DB layout**)
- `frontend/` – Angular + [Angular Material](https://material.angular.dev/). The former Java Web Start
  programme publisher is now the admin page *Programme* (plus *Speeches*), plain Angular only.

No Struts-style actions and no JSPs/server-side views are used.

## Build and run

```
cd frontend && npm install && npm run build        # produces frontend/dist
cd ../backend && mvn package                        # bundles the Angular app into the jar (Maven 3.9+, JDK 21)
java -jar target/corga-backend-3.0.0-SNAPSHOT.jar   # http://localhost:8080
```

Development: `mvn spring-boot:run` in `backend/` and `npm start` in `frontend/` (http://localhost:4200, proxies `/api`).

### Java setup on Windows (PowerShell)

Maven must run with **JDK 21 or newer**. Check `mvn -version` for the
Java version Maven actually uses; the compiler's `release 21` log line alone does not confirm this.
An older JDK cannot compile records, text blocks, or switch arrows and can produce misleading syntax errors.

## Database

The schema keeps the original tables/columns. On start the schema and seed data are created automatically
if `k_countries` is missing (disable with `corga.db.init=never`).
Automatic setup also ensures that `papers.password` has a unique constraint, including
on existing installations. Startup fails if duplicate stored passwords prevent this;
resolve them explicitly rather than allowing a password to identify multiple papers.
Sequential duplicate submissions and database constraint violations from concurrent
submissions both return a clear "password already in use" error.

| Server | How |
|---|---|
| HSQLDB (default) | file DB `./data/corgadb`, nothing to do |
| MySQL / MariaDB | `--spring.profiles.active=mysql`, env `CORGA_DB_URL`, `CORGA_DB_USER`, `CORGA_DB_PASSWORD` |
| MS SQL Server | `--spring.profiles.active=mssql`, same env variables |

Manual setup scripts: `backend/src/main/resources/db/{hsqldb,mysql,mssql}/schema.sql` and `db/data.sql`.
Existing installations with `corga.db.init=never` must apply
`backend/src/main/resources/db/unique-paper-password.sql` once, after resolving any duplicate
values. New schemas already include the constraint. Existing legacy plaintext paper
passwords remain supported by the submission pre-check.
Note: only HSQLDB has been tested; the MySQL and MSSQL scripts have not been run against real servers.

## Configuration

See `backend/src/main/resources/application.yml` (`corga.*`: conference data, mail/SMTP, file storage, upload
limits, admin credentials, token secret, deployment URL/CORS). Without an SMTP host, mails are only logged.
**Change the admin password (default admin/change-me) and the token secret before production use.**

## Branding and templates

The default frontend reinterprets the legacy steel-blue header/footer and reuses the original
corga logos and a vector-redrawn favicon (with a transparent background). Edit `frontend/public/theme.css` for
colours, fonts, banner/logo imagery, and layout styling. Replace
`frontend/src/app/shared/site-header/header.html` and
`frontend/src/app/shared/site-footer/footer.html` to change the shared templates, then rebuild.
See [frontend customisation](frontend/README.md#customise-a-deployment) for details, including
external theme files that can be changed without rebuilding the JAR.

## Usage overview

- Public: paper submission/update (by paper password), registration, published programme.
- Reviewers: link mailed by the organisers, `/review/{id}?token=…`.
- Admin (`/admin`, HTTP Basic credentials): papers, reviewers, assignments, ranking, participants (invoice/badge PDFs),
  SQL views (+CSV), programme publisher (preview, publish/unpublish), invited speeches.
