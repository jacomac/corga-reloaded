# Development Guide

This guide covers setting up a local development environment, building and testing corga, and the technical
reference previously kept in the root README. For production installation, use the
[Deployment Guide](deployment.md).

## What the codebase contains

corga is a migration of the original JSP/servlet application:

- `backend/` — Spring Boot 3.5 / Java 21 REST service using `JdbcTemplate` and the existing database layout.
- `frontend/` — Angular 22 and Angular Material single-page application. The former Java Web Start programme
  publisher is now the admin **Programme** page, alongside **Speeches**.

The application does not use Struts-style actions or JSP/server-side views. The backend serves the compiled
frontend from the executable JAR in a production build.

## Prerequisites

Install these tools before building (the links below point to their official download pages):

- **Git** to clone and manage the repository ([downloads](https://git-scm.com/downloads)).
- **JDK 21 or newer**. The backend compiles with Java 21 and uses Java language features unavailable in older JDKs.
  [Eclipse Temurin 21 downloads](https://adoptium.net/temurin/releases/?version=21) are one option.
- **Apache Maven 3.9 or newer** ([download and installation instructions](https://maven.apache.org/download.cgi)).
- **Node.js supported by Angular CLI 22.3**: Node `22.22.3` or newer in the 22.x line, `24.15.0` or newer in the
  24.x line, or `26.0.0` or newer ([Node.js downloads](https://nodejs.org/en/download)). The project declares
  **npm 10.9.8** in `frontend/package.json`.
- **Visual Studio Code** is a recommended editor, but not required ([download](https://code.visualstudio.com/Download)).

Useful VS Code extensions include Extension Pack for Java, Spring Boot Extension Pack, Angular Language Service,
and EditorConfig support if you use it in your own setup.

On Windows, install a JDK 21 distribution and set `JAVA_HOME` to its installation directory; add its `bin`
directory to `Path`. Install Maven and add its `bin` directory to `Path`, then install a supported Node.js version.
Restart the terminal after changing environment variables. On macOS or Linux, use the package manager or version
manager appropriate for your platform, while keeping to the versions above.

Verify that your terminal resolves the expected installations:

```powershell
git --version
java -version
mvn -version
node --version
npm --version
```

On Windows, pay particular attention to `mvn -version`: it reports the Java runtime Maven actually uses. Ensure
`JAVA_HOME` points to JDK 21 or newer. A compiler log mentioning `release 21` does not prove that Maven itself is
running on a compatible JDK; an older JDK can report confusing syntax errors.

## Get the code and install frontend dependencies

Clone the repository, open its root directory in your editor, and install the locked frontend dependencies:

```powershell
git clone https://github.com/jacomac/corga-reloaded.git
cd corga-reloaded
cd frontend
npm ci
cd ..
```

Use `npm ci` for a clean install from `package-lock.json`. Run frontend commands from `frontend/` and Maven
commands from `backend/`.

## Run the application for development

Run the backend and frontend in separate terminals. From the repository root, start the backend in one terminal:

```powershell
cd backend
mvn spring-boot:run
```

In another terminal, start Angular's development server:

```powershell
cd frontend
npm start
```

Open `http://localhost:4200`. The development server proxies `/api` requests to the backend at
`http://localhost:8080` using `frontend/proxy.conf.json`. The Angular server reloads the frontend as you edit;
the Spring Boot process must be restarted when backend code changes unless you configure a local devtools workflow.

The default HSQLDB database is file-based and needs no separate database installation. When running Maven from
`backend/`, its default data directory is `backend/data/`; uploaded files are stored under `backend/data/files/`.
Keep generated data and uploaded submissions out of source control.

## Build and package

Build the frontend before packaging so its production output is included in the JAR:

```powershell
cd frontend
npm run build
cd ..\backend
mvn package
java -jar target\corga-backend-3.0.0-SNAPSHOT.jar
```

The site is then available at `http://localhost:8080`. Maven 3.9+ and JDK 21+ are required. The frontend build is
written to `frontend/dist`; Maven copies it into the backend's static resources when packaging.

## Run tests

Run backend tests from `backend/`:

```powershell
mvn test
```

Run frontend unit tests from `frontend/`:

```powershell
npm test
```

The frontend test script invokes Angular's Vitest runner.

## Database

The database schema retains the original tables and columns. On application startup, the schema and seed data are
created if `k_countries` is missing. Set `corga.db.init=never` to disable automatic initialization.

Automatic initialization also ensures that `papers.password` has a unique constraint, including for existing
installations. Startup fails if duplicate stored passwords prevent this; resolve duplicates explicitly rather than
allowing a paper password to identify multiple papers. Sequential duplicate submissions and database constraint
violations from concurrent submissions return a clear "password already in use" error.

| Database | Configuration |
|---|---|
| HSQLDB (default) | File database at `./data/corgadb`; nothing else to install. |
| MySQL / MariaDB | Activate `--spring.profiles.active=mysql`; configure `CORGA_DB_URL`, `CORGA_DB_USER`, and `CORGA_DB_PASSWORD`. |
| MS SQL Server | Activate `--spring.profiles.active=mssql`; configure the same `CORGA_DB_*` variables. |

Manual schema scripts are in `backend/src/main/resources/db/`: `hsqldb/schema.sql`, `mysql/schema.sql`,
`mssql/schema.sql`, and `data.sql`. Existing installations with `corga.db.init=never` must apply
`unique-paper-password.sql` once, after resolving any duplicate values. New schemas already include the
constraint. Existing legacy plaintext paper passwords remain supported by the submission pre-check.

Only HSQLDB has been tested by the project; the MySQL and MS SQL Server scripts have not been run against real
servers.

## Configuration and safe local use

Application defaults are in `backend/src/main/resources/application.yml`. The `corga.*` properties cover
conference data, mail/SMTP, file storage, upload limits, admin credentials, token secret, deployment URL, and CORS.
Spring Boot command-line options or an external configuration file can override these values.

The local defaults are for development only. In particular, change the default admin credentials (`admin` /
`change-me`) and token secret before any production deployment. Without an SMTP host, outgoing emails are logged
instead of delivered. See the [Conference Administration Guide](conference-administration.md) for user workflows
and the [Deployment Guide](deployment.md) for production configuration.

## Customising the application

The default frontend reinterprets the legacy steel-blue header/footer and reuses the Corga logos and a
vector-redrawn favicon. Edit `frontend/public/theme.css` for colours, fonts, banner/logo imagery, and layout
styling. Replace `frontend/src/app/shared/site-header/header.html` and
`frontend/src/app/shared/site-footer/footer.html` to change the shared templates, then rebuild.

See the [Customising and Branding Guide](customising-and-branding.md) for deployment-safe theme overrides and
event-specific branding. The [frontend README](../frontend/README.md#customise-a-deployment) contains additional
frontend implementation details.

## Application capabilities

- **Public:** conference information, paper submission and updates (by paper password), participant registration,
  and the published programme.
- **Reviewers:** private invitation link for assigned papers, with review forms and paper downloads.
- **Administrators:** `/admin` (HTTP Basic credentials) for papers, reviewers, assignments, ranking, participants,
  invoice and badge PDFs, SQL views with CSV export, programme publishing, and invited speeches.

Read the [Conference Administration Guide](conference-administration.md) for the end-to-end workflow.
