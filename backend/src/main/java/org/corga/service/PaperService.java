package org.corga.service;

import java.io.IOException;
import java.time.Clock;
import java.time.LocalDate;
import java.util.Map;

import org.corga.config.CorgaProperties;
import org.corga.model.Models;
import org.corga.model.Models.Paper;
import org.corga.model.Models.PaperInput;
import org.corga.model.Models.Person;
import org.corga.model.Models.SubmissionRequest;
import org.corga.repo.PaperRepository;
import org.corga.repo.PeopleRepository;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
public class PaperService {

    private static final String PASSWORD_IN_USE = "This password is already in use, please choose another one.";

    public record PaperAccess(Paper paper, Person person) {}

    private final PaperRepository papers;
    private final PeopleRepository people;
    private final TokenService tokens;
    private final FileStorageService files;
    private final MailService mail;
    private final CorgaProperties props;
    private final Clock clock;

    public PaperService(PaperRepository papers, PeopleRepository people, TokenService tokens,
            FileStorageService files, MailService mail, CorgaProperties props, Clock clock) {
        this.papers = papers;
        this.people = people;
        this.tokens = tokens;
        this.files = files;
        this.mail = mail;
        this.props = props;
        this.clock = clock;
    }

    public boolean submissionsOpen() {
        return !LocalDate.now(clock).isAfter(props.paperSubmissionDeadline());
    }

    private void ensureSubmissionsOpen() {
        if (!submissionsOpen()) {
            throw new IllegalArgumentException("Submission Deadline reached. Paper submissions to the "
                    + props.conference().name() + " are no longer possible.");
        }
    }

    @Transactional
    public Paper submit(SubmissionRequest req, MultipartFile file) throws IOException {
        ensureSubmissionsOpen();
        PaperInput p = req.paper();
        if (papers.findByPassword(tokens.passwordCandidates(p.password())).isPresent()) {
            throw new IllegalArgumentException(PASSWORD_IN_USE);
        }
        String stored = files.storePaper(file);
        int personId = people.insert(req.person(), null);
        people.addRole(personId, Models.ROLE_SUBMITTER, null);
        int paperId;
        try {
            paperId = papers.insert(personId, p, stored, tokens.storedPassword(p.password()));
        } catch (DuplicateKeyException e) {
            throw new IllegalArgumentException(PASSWORD_IN_USE, e);
        }
        notifySubmitter(req.person().email(), req.person().firstName(), req.person().lastName(), p, false);
        return papers.find(paperId).orElseThrow();
    }

    public PaperAccess access(String password) {
        Paper paper = papers.findByPassword(tokens.passwordCandidates(password))
                .orElseThrow(() -> new SecurityException("No paper found for this password."));
        return new PaperAccess(paper, people.find(paper.submittingPersonId()).orElse(null));
    }

    @Transactional
    public Paper update(int paperId, String password, SubmissionRequest req, MultipartFile file) throws IOException {
        ensureSubmissionsOpen();
        Paper paper = access(password).paper();
        if (paper.paperId() != paperId) {
            throw new SecurityException("The password does not belong to this paper.");
        }
        String stored = file == null || file.isEmpty() ? null : files.storePaper(file);
        papers.update(paperId, req.paper(), stored);
        people.update(paper.submittingPersonId(), req.person());
        if (stored != null) {
            files.deletePaper(paper.paperFile());
        }
        notifySubmitter(req.person().email(), req.person().firstName(), req.person().lastName(), req.paper(), true);
        return papers.find(paperId).orElseThrow();
    }

    private void notifySubmitter(String email, String first, String last, PaperInput p, boolean update) {
        var c = props.conference();
        String body = MailService.fill("""
                Dear ##first## ##last##,

                your paper "##title##" has been ##what## for the ##conference##.

                You can modify your submission until ##closing## using the password you have chosen.

                Best regards,
                The Conference Organizers <##admin##>
                """, Map.of("first", first, "last", last, "title", p.title(), "what",
                update ? "updated" : "submitted", "conference", c.name(), "closing",
                c.deadlineForPaperSubmissions(),
                "admin", props.mail().administrator()));
        mail.send(email, (update ? "Paper updated: " : "Paper submitted: ") + c.name(), body);
        mail.send(props.mail().organizer(), "Paper " + (update ? "update" : "submission") + ": " + p.title(),
                p.authors() + " - " + p.title());
    }
}
