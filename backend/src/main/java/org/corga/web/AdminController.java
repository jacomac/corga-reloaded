package org.corga.web;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.stream.Collectors;

import org.corga.config.CorgaProperties;
import org.corga.model.Models;
import org.corga.model.Models.PaperOverview;
import org.corga.model.Models.Participant;
import org.corga.model.Models.Person;
import org.corga.model.Models.PersonInput;
import org.corga.model.Models.RankingRow;
import org.corga.model.Models.Reviewer;
import org.corga.model.Models.TableResult;
import org.corga.repo.PaperRepository;
import org.corga.repo.PeopleRepository;
import org.corga.repo.ReviewRepository;
import org.corga.repo.ViewRepository;
import org.corga.service.FileStorageService;
import org.corga.service.MailService;
import org.corga.service.PdfService;
import org.corga.service.ReviewerService;
import org.springframework.core.io.Resource;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;

/** Administration endpoints (HTTP Basic, role ADMIN). */
@RestController
@RequestMapping("/api/admin")
public class AdminController {

    public record AssignRequest(int reviewerId, int paperId) {}

    public record NotifyRequest(List<Integer> reviewerIds) {}

    public record AcceptanceNotice(boolean accepted, String message) {}

    private final PaperRepository papers;
    private final PeopleRepository people;
    private final ReviewRepository reviews;
    private final ViewRepository views;
    private final ReviewerService reviewers;
    private final FileStorageService files;
    private final PdfService pdf;
    private final MailService mail;
    private final CorgaProperties props;

    public AdminController(PaperRepository papers, PeopleRepository people, ReviewRepository reviews,
            ViewRepository views, ReviewerService reviewers, FileStorageService files, PdfService pdf,
            MailService mail, CorgaProperties props) {
        this.papers = papers;
        this.people = people;
        this.reviews = reviews;
        this.views = views;
        this.reviewers = reviewers;
        this.files = files;
        this.pdf = pdf;
        this.mail = mail;
        this.props = props;
    }

    @GetMapping("/ping")
    public String ping() {
        return "ok";
    }

    // ---- papers
    @GetMapping("/papers")
    public List<PaperOverview> papers() {
        return papers.findAll().stream().map(p -> {
            Person s = people.find(p.submittingPersonId()).orElse(null);
            return new PaperOverview(p, s == null ? "" : s.firstName() + " " + s.lastName(),
                    s == null ? "" : s.email(), reviews.reviewsOfPaper(p.paperId()));
        }).collect(Collectors.toList());
    }

    @GetMapping("/papers/{id}/file")
    public ResponseEntity<Resource> paperFile(@PathVariable int id) throws IOException {
        var paper = papers.find(id).orElseThrow(NoSuchElementException::new);
        return FileResponses.file(files.paperPath(paper.paperFile()).orElseThrow(NoSuchElementException::new));
    }

    @DeleteMapping("/papers/{id}")
    public void deletePaper(@PathVariable int id) {
        papers.find(id).ifPresent(p -> {
            papers.delete(id);
            files.deletePaper(p.paperFile());
        });
    }

    @PostMapping("/papers/{id}/notify-acceptance")
    public void notifyAcceptance(@PathVariable int id, @RequestBody AcceptanceNotice notice) {
        var paper = papers.find(id).orElseThrow(NoSuchElementException::new);
        Person s = people.find(paper.submittingPersonId()).orElseThrow(NoSuchElementException::new);
        var c = props.conference();
        String result = notice.accepted()
                ? "we are pleased to inform you that your paper has been ACCEPTED"
                : "we regret to inform you that your paper has NOT been accepted";
        String text = MailService.fill("""
                Dear ##first## ##last##,

                ##result## for the ##conference## ("##title##").

                ##message##

                Best regards,
                The Conference Organizers <##admin##>
                """, java.util.Map.of("first", s.firstName(), "last", s.lastName(), "result", result,
                "conference", c.name(), "title", paper.title(),
                "message", notice.message() == null ? "" : notice.message(), "admin", props.mail().administrator()));
        mail.send(s.email(), "Notification of acceptance: " + c.name(), text);
    }

    // ---- reviewers
    @GetMapping("/reviewers")
    public List<Reviewer> reviewers() {
        return people.reviewers();
    }

    @PostMapping("/reviewers")
    public Reviewer createReviewer(@RequestBody @Valid PersonInput in) {
        return reviewers.create(in);
    }

    @DeleteMapping("/reviewers/{id}")
    public void deleteReviewer(@PathVariable int id) {
        reviewers.delete(id);
    }

    @GetMapping("/reviewers/{id}/link")
    public java.util.Map<String, String> reviewerLink(@PathVariable int id) {
        return java.util.Map.of("link", reviewers.reviewLink(id));
    }

    @PostMapping("/reviewers/notify")
    public List<Integer> notifyReviewers(@RequestBody NotifyRequest req) {
        return reviewers.notifyReviewers(req.reviewerIds());
    }

    @PostMapping("/assignments")
    public void assign(@RequestBody AssignRequest r) {
        papers.find(r.paperId()).orElseThrow(NoSuchElementException::new);
        if (!people.hasRole(r.reviewerId(), Models.ROLE_REVIEWER)) {
            throw new IllegalArgumentException("Person " + r.reviewerId() + " is not a reviewer.");
        }
        reviews.assign(r.reviewerId(), r.paperId());
    }

    @DeleteMapping("/assignments")
    public void unassign(@RequestParam int reviewerId, @RequestParam int paperId) {
        reviews.unassign(reviewerId, paperId);
    }

    @GetMapping("/ranking")
    public List<RankingRow> ranking() {
        return reviews.ranking();
    }

    // ---- participants
    @GetMapping("/participants")
    public List<Participant> participants() {
        List<Person> all = new ArrayList<>(people.findByRole(Models.ROLE_PARTICIPANT));
        people.findByRole(Models.ROLE_GUEST).stream().filter(g -> all.stream()
                .noneMatch(p -> p.personId() == g.personId())).forEach(all::add);
        return all.stream().map(p -> new Participant(p, people.roles(p.personId()), people.options(p.personId())))
                .collect(Collectors.toList());
    }

    @PutMapping("/participants/{id}")
    public Participant updateParticipant(@PathVariable int id, @RequestBody @Valid PersonInput in) {
        people.find(id).orElseThrow(NoSuchElementException::new);
        people.update(id, in);
        Person p = people.find(id).orElseThrow();
        return new Participant(p, people.roles(id), people.options(id));
    }

    @DeleteMapping("/participants/{id}")
    public void deleteParticipant(@PathVariable int id) {
        people.removeRole(id, Models.ROLE_PARTICIPANT);
        people.removeRole(id, Models.ROLE_GUEST);
        if (people.roles(id).isEmpty()) {
            people.delete(id);
        }
    }

    @GetMapping(value = "/participants/{id}/invoice", produces = MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<Resource> invoice(@PathVariable int id,
            @RequestParam(defaultValue = "false") boolean student) {
        Person p = people.find(id).orElseThrow(NoSuchElementException::new);
        return FileResponses.bytes(pdf.invoice(p, id, student), "invoice-" + id + ".pdf",
                MediaType.APPLICATION_PDF);
    }

    @GetMapping(value = "/badges", produces = MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<Resource> badges(@RequestParam(required = false) List<Integer> ids) {
        List<Person> list = new ArrayList<>(people.findByRole(Models.ROLE_PARTICIPANT));
        people.findByRole(Models.ROLE_GUEST).stream().filter(g -> list.stream()
                .noneMatch(p -> p.personId() == g.personId())).forEach(list::add);
        if (ids != null && !ids.isEmpty()) {
            list.removeIf(p -> !ids.contains(p.personId()));
        }
        return FileResponses.bytes(pdf.badges(list), "badges.pdf", MediaType.APPLICATION_PDF);
    }

    // ---- SQL views
    @GetMapping("/views")
    public List<String> viewNames() {
        return views.names();
    }

    @GetMapping("/views/{name}")
    public TableResult view(@PathVariable String name) {
        return views.execute(name);
    }

    @GetMapping(value = "/views/{name}/csv", produces = "text/csv")
    public ResponseEntity<Resource> viewCsv(@PathVariable String name) {
        TableResult t = views.execute(name);
        StringBuilder sb = new StringBuilder("\uFEFF");
        sb.append(t.columns().stream().map(AdminController::csv).collect(Collectors.joining(";"))).append("\r\n");
        for (List<Object> row : t.rows()) {
            sb.append(row.stream().map(o -> csv(o == null ? "" : o.toString())).collect(Collectors.joining(";")))
                    .append("\r\n");
        }
        return FileResponses.bytes(sb.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8), name + ".csv",
                MediaType.parseMediaType("text/csv;charset=UTF-8"));
    }

    private static String csv(String s) {
        return "\"" + s.replace("\"", "\"\"") + "\"";
    }
}
