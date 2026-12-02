# <img src="frontend/public/corga-logo.jpg" alt="" width="36" align="top"> corga, the conference organizer

_corga_ is an open-source web application for organizing academic conferences, from the call for papers through
peer review and programme publication to participant registration and event-day badges. Authors submit and update
papers, reviewers complete reviews through private links, and organizers manage the workflow from an administration
area.

The application also supports invited speeches, public programme publication, registration fees and options,
registration confirmations, invoice PDFs, and printable badge sheets. It is built with an Angular frontend and a
Spring Boot REST backend.

## A conference lifecycle with corga

The flow below shows the main stages supported by the application. Registration can overlap with paper review and
programme preparation; event announcements and broader outreach are handled by organizers using their usual
channels.

```mermaid
flowchart LR
    A["Plan and announce<br/>the event"] --> B["Collect paper<br/>submissions"]
    B --> C["Assign reviewers<br/>and review papers"]
    C --> D["Decide and build<br/>the programme"]
    D --> E["Publish the<br/>programme"]
    A --> F["Register<br/>participants"]
    F --> G["Issue invoices<br/>and follow up externally"]
    E --> H["Welcome attendees<br/>at the event"]
    G --> I["Print badges"]
    I --> H
```

## Guides

1. [Deployment](docs/deployment.md) — production setup with nginx or Apache, HTTPS, and Let's Encrypt.
2. [Customising and branding](docs/customising-and-branding.md) — configure an event's details, colours, logos, and templates.
3. [Conference administration](docs/conference-administration.md) — submissions, reviews, programme, registration,
   invoices, and badges.
4. [Development](docs/development.md) — prerequisites, recommended development setup, build and run, tests,
   configuration, and database details.
