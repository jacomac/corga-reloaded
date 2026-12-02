package org.corga.config;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.List;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

@ConfigurationProperties(prefix = "corga")
public record CorgaProperties(
        Db db,
        Conference conference,
        Mail mail,
        Storage storage,
        Upload upload,
        Security security,
        @DefaultValue("http://localhost:4200") String deploymentUrl,
        @DefaultValue("http://localhost:4200") List<String> corsAllowedOrigins) {

    public record Db(@DefaultValue("auto") String init) {}

    public record Conference(
            String name,
            String organizingInstitution,
            String place,
            String time,
            String deadlineForPaperSubmissions,
            String deadlineForReviews,
            String notificationOfAcceptance,
            String registrationFee,
            String registrationFeeStudent,
            List<String> paymentMethods,
            List<String> registrationOptions) {}

    public record Mail(String administrator, String organizer) {}

    public record Storage(@DefaultValue("./data/files") String directory) {}

    public record Upload(@DefaultValue("pdf,ps,rtf,doc,docx,ppt,pptx,zip,tar,gz,tgz") List<String> allowedExtensions) {}

    public record Security(String adminUser, String adminPassword, String tokenSecret) {}

    public LocalDate paperSubmissionDeadline() {
        try {
            return LocalDate.parse(conference.deadlineForPaperSubmissions());
        } catch (DateTimeParseException e) {
            throw new IllegalStateException(
                    "corga.conference.deadline-for-paper-submissions must use ISO format yyyy-MM-dd.",
                    e);
        }
    }
}
