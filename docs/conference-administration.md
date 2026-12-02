# Conference administration

This guide follows the lifecycle of a conference in corga. Admin pages are under `/admin`; sign in at
`/admin/login` with the configured HTTP Basic account. Configure event dates, fees, contact addresses, and SMTP
before opening the site to the public. See the [deployment guide](deployment.md) and
[customising and branding guide](customising-and-branding.md) for setup.

## 1. Announce the event

Set the conference name, host, venue, dates, fees, and registration options in `corga.conference.*`. The public
home page then shows the event details and links to paper submission, registration, and the programme. Share the
public site URL through your usual mailing lists, conference directories, and social channels.

corga does not provide a general event-announcement or mailing-list campaign tool. The configured paper-submission
deadline is displayed and included in submitter emails. New submissions and updates are accepted through the
configured deadline date; after that date, the submission form is replaced by a closure notice and the API rejects
submission attempts.

## 2. Receive and manage scientific papers

Authors use `/submit` to enter their contact details and paper metadata, then upload a paper. The current allowed
extensions and upload size are set by backend configuration (`corga.upload.allowed-extensions` and the Spring
multipart limits). The submitter chooses a password for later updates; ask authors to keep it safe. Updates use that
password and can replace the uploaded file. The application sends a confirmation/update email when SMTP is
configured.

In **Admin → Papers**, organizers can view submissions, download files, assign or remove reviewers, send an
acceptance or rejection notification with an optional message, and delete a paper. Use **Reviewers** to create the
reviewers before assigning them. Deleting a paper also removes its reviews and uploaded paper file.

[![Admin papers list with fictional submissions, reviewer assignments, and paper actions](images/thumbnails/admin-papers.png)](images/admin-papers.png)
*Paper submissions and reviewer assignments in the admin list.*

## 3. Run peer review and make decisions

1. In **Admin → Reviewers**, add each reviewer with their contact details.
2. Select reviewers and choose **Notify selected reviewers by e-mail**. Each message contains a signed review link;
   links point to the configured `corga.deployment-url`, so verify that setting before sending.
3. In **Admin → Papers**, assign one or more reviewers to each paper. Reviewers use their link to see assigned
   papers, download files, and fill in the review form.
4. Monitor submissions and grades in **Admin → Ranking**. Reviewers cannot change a review after completing it.
5. After the committee decides, use **Accept** or **Reject** on each paper in **Admin → Papers** to email the
   submitter. These buttons send notifications; the decision should be recorded by the organizers as part of their
   own process.

Check SMTP and the public deployment URL before notifying reviewers or authors. Without SMTP, the mail content is
logged by the backend and is not delivered.

[![Admin reviewer list with a fictional reviewer and reviewer invitation controls](images/thumbnails/admin-reviewers.png)](images/admin-reviewers.png)
*Reviewer list, invitations, and reviewer management.*

## 4. Add invited speakers and build the programme

In **Admin → Speeches**, create an invited speech with its title, speaker name(s), abstract, and optional contact
email. Edit or delete entries here as details change.

[![Admin invited speeches list and form](images/thumbnails/admin-speeches.png)](images/admin-speeches.png)
*Add and manage invited speeches.*

Open **Admin → Programme** to construct the schedule. Choose an available paper, invited speech, or break from
**Add entry**, enter its start time and duration, and add it. Edit start/end times, presenter, and title in the
programme table; set each day's heading as needed. Review the full draft before making it public.

[![Admin programme publisher with a fictional draft schedule](images/thumbnails/admin-programme.png)](images/admin-programme.png)
*Build the schedule and publish the programme.*

The public `/programme` page shows the published snapshot, not an unpublished draft. Choose **Publish** when ready.
Later draft edits do not change the existing public snapshot; publish again to replace it. Choose **Unpublish** to
remove the public programme. Confirm the public page after publishing.

[![Published public programme with fictional sessions](images/thumbnails/public-programme.png)](images/public-programme.png)
*The published programme as visitors see it.*

## 5. Register participants

Participants use `/register` to provide their details, select student status, choose a configured payment method,
and submit any configured registration options. They must accept the data-protection statement. A confirmation
email is sent if SMTP is configured, and the organizer address receives a registration notification.

[![Public registration form with configured fee and option fields](images/thumbnails/public-registration.png)](images/public-registration.png)
*Participant registration form and event options.*

In **Admin → Participants**, review registrations, edit details, and remove records. The list shows the selected
payment method; corga does not provide payment reconciliation or a paid/unpaid ledger, so track payment status
separately.

## 6. Issue invoices and print badges

When a participant selects the payment method exactly named **Invoice**, corga generates an invoice PDF and
attaches it to the registration confirmation email. If SMTP is unavailable, the email is only logged. Organizers
can also download a regular or student invoice for an existing participant from **Admin → Participants**. The PDF
uses the configured institution, event, and fee values. Check the generated invoice against your local tax and
accounting requirements; customize the source if you need different invoice fields or legal wording.

Select individual people in **Admin → Participants** and choose **Badges (selected, or all)**. With no boxes
selected, the PDF includes all listed participants and guests; with selections, it includes only those people.
The generated A4 PDF lays out ten badges per page. Print and cut the sheets using your preferred badge stock.

[![Admin participant list with invoice and badge actions](images/thumbnails/admin-participants.png)](images/admin-participants.png)
*Participant records with invoice and badge actions.*

## Practical pre-event checklist

- Confirm event details, dates, fees, payment options, and registration questions.
- Verify public HTTPS, administrator credentials, SMTP delivery, and the reviewer-link base URL.
- Test one paper submission/update, one registration, a reviewer invitation, and an invoice email before announcing.
- Back up the database, uploaded papers, and published programme snapshot.
- Review the published programme and generate a sample badge sheet before printing all badges.
