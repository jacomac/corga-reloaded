package org.corga.model;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** Transport objects shared by repositories, services and controllers. */
public final class Models {
    private Models() {}

    public static final int ROLE_ORGANISER = 1;
    public static final int ROLE_REVIEWER = 2;
    public static final int ROLE_SUBMITTER = 3;
    public static final int ROLE_PARTICIPANT = 4;
    public static final int ROLE_GUEST = 5;

    public static final int STATUS_PENDING = 1;
    public static final int STATUS_IN_WORK = 2;
    public static final int STATUS_COMPLETED = 3;

    public record Country(int id, String country) {}

    public record PersonInput(
            @Size(max = 50) String personTitle,
            @NotBlank @Size(max = 100) String firstName,
            @NotBlank @Size(max = 100) String lastName,
            @NotBlank @Size(max = 100) String organization,
            @Size(max = 100) String department,
            @NotBlank @Size(max = 100) String streetPO,
            @NotBlank @Size(max = 50) String zipCode,
            @NotBlank @Size(max = 100) String city,
            @Min(1) int countryId,
            @NotBlank @Email @Size(max = 100) String email,
            @Size(max = 50) String phone,
            @Size(max = 50) String fax,
            @NotBlank @Size(max = 50) String gender) {}

    public record Person(
            int personId, String personTitle, String firstName, String lastName, String organization,
            String department, String streetPO, String zipCode, String city, Integer countryId, String country,
            String email, String phone, String fax, String gender, String paymentMethod, LocalDate entryDate) {}

    /** Minimal person data for reviewers (with their roles status, e.g. whether they have been notified). */
    public record Reviewer(int personId, String firstName, String lastName, String email, String organization,
            String status) {}

    public record PaperInput(
            @NotBlank @Size(max = 255) String authors,
            @NotBlank @Size(max = 255) String title,
            @Size(max = 255) String acronym,
            @NotBlank String paperAbstract,
            @NotNull @Size(min = 8, max = 8) String password) {}

    public record SubmissionRequest(
            @Valid @NotNull PersonInput person,
            @Valid @NotNull PaperInput paper,
            @AssertTrue(message = "The data protection statement must be accepted") boolean dataProtectionAccepted) {}

    public record Paper(
            int paperId, String authors, String title, String acronym, String paperAbstract,
            LocalDateTime submissionTime, int submittingPersonId, String paperFile, LocalDateTime lastUpdate) {}

    public record PaperOverview(
            Paper paper, String submitterName, String submitterEmail, List<ReviewSummary> reviews) {}

    public record ReviewSummary(int reviewId, int reviewerId, String reviewerName, int progressStatusId,
            String status, Integer overallGrade) {}

    public record Option(int optionNumber, String optionName, String optionValue) {}

    public record RegistrationRequest(
            @Valid @NotNull PersonInput person,
            @NotBlank String paymentMethod,
            boolean student,
            @Valid List<Option> options,
            @AssertTrue(message = "The data protection statement must be accepted") boolean dataProtectionAccepted) {}

    public record Participant(Person person, List<Integer> roles, List<Option> options) {}

    // ---- reviews
    public record PredefinedAnswer(int id, String answer) {}

    public record Question(int id, String question, List<PredefinedAnswer> answers) {}

    public record ReviewAnswer(int questionId, Integer answerId, String text) {}

    public record ReviewForm(
            int reviewId, int paperId, int progressStatusId,
            String detailedCommentsToTheAuthor, String additionalCommentsToTheOrganisers,
            Integer overallGrade, List<ReviewAnswer> answers) {}

    public record ReviewSubmission(
            String detailedCommentsToTheAuthor,
            String additionalCommentsToTheOrganisers,
            @Min(1) @jakarta.validation.constraints.Max(6) int overallGrade,
            List<ReviewAnswer> answers) {}

    public record ReviewerPaper(Paper paper, int reviewId, int progressStatusId, String status) {}

    public record RankingRow(int paperId, String title, String reviewStatus, Integer overallGrade,
            String detailedComments, String commentsToOrganisers, String reviewedBy) {}

    // ---- programme
    public record ProgrammeEntry(int id, String from, String to, String presenter, String title,
            String entryType, Integer refId, int dayId) {}

    public record PotentialEntry(int id, String type, String title, String presenter) {}

    public record NewProgrammeEntry(@NotBlank String type, int refId, @NotBlank String from, @NotBlank String to) {}

    public record ProgrammeEntryUpdate(String from, String to, String presenter, String title) {}

    public record InvitedSpeech(int speechId, String title, String speakers, String speechAbstract,
            Integer contactPersonId, String contactEmail) {}

    public record InvitedSpeechInput(@NotBlank @Size(max = 255) String title, @Size(max = 50) String speakers,
            @Size(max = 2000) String speechAbstract, @Email String contactEmail) {}

    public record Day(int dayId, String name, String heading) {}

    public record ProgrammeDay(Day day, List<ProgrammeEntry> entries) {}

    public record Programme(String conferenceName, String conferenceTime, String place,
            List<ProgrammeDay> days, boolean published) {}

    public record EntryDetails(String entryType, String title, String presenter, String abstractText) {}

    // ---- generic result of an sql view
    public record TableResult(String name, List<String> columns, List<List<Object>> rows) {}
}
