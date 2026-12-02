package org.corga.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;

import org.corga.config.CorgaProperties;
import org.corga.repo.PaperRepository;
import org.corga.repo.PeopleRepository;
import org.junit.jupiter.api.Test;

class PaperServiceTest {

    @Test
    void submissionsRemainOpenThroughTheDeadlineDate() {
        LocalDate deadline = LocalDate.of(2026, 12, 2);
        PaperService service = service(deadline, deadline.atTime(23, 59).toInstant(ZoneOffset.UTC));

        assertTrue(service.submissionsOpen());
    }

    @Test
    void submissionsAndUpdatesAreRejectedAfterTheDeadline() {
        LocalDate today = LocalDate.of(2026, 12, 3);
        PaperService service = service(today.minusDays(1), today.atStartOfDay().toInstant(ZoneOffset.UTC));

        assertFalse(service.submissionsOpen());
        String message = "Submission Deadline reached. Paper submissions to the Example Conference are no longer possible.";
        assertEquals(message, assertThrows(IllegalArgumentException.class, () -> service.submit(null, null)).getMessage());
        assertEquals(message, assertThrows(IllegalArgumentException.class,
                () -> service.update(1, "password", null, null)).getMessage());
    }

    private static PaperService service(LocalDate deadline, Instant now) {
        var properties = new CorgaProperties(
                new CorgaProperties.Db("auto"),
                new CorgaProperties.Conference("Example Conference", "", "", "", deadline.toString(),
                        "", "", "", "", List.of(), List.of()),
                new CorgaProperties.Mail("admin@example.org", "organizer@example.org"),
                new CorgaProperties.Storage("./data/files"),
                new CorgaProperties.Upload(List.of("pdf")),
                new CorgaProperties.Security("admin", "secret", "token-secret"),
                "http://localhost:4200",
                List.of("http://localhost:4200"));

        return new PaperService(mock(PaperRepository.class), mock(PeopleRepository.class), mock(TokenService.class),
                mock(FileStorageService.class), mock(MailService.class), properties,
                Clock.fixed(now, ZoneOffset.UTC));
    }
}
