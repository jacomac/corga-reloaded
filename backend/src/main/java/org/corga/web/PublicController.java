package org.corga.web;

import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;

import org.corga.config.CorgaProperties;
import org.corga.model.Models.Country;
import org.corga.model.Models.EntryDetails;
import org.corga.model.Models.Paper;
import org.corga.model.Models.Person;
import org.corga.model.Models.Programme;
import org.corga.model.Models.RegistrationRequest;
import org.corga.model.Models.SubmissionRequest;
import org.corga.repo.PeopleRepository;
import org.corga.repo.ProgrammeRepository;
import org.corga.service.PaperService;
import org.corga.service.PaperService.PaperAccess;
import org.corga.service.ProgrammeService;
import org.corga.service.RegistrationService;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import jakarta.validation.Valid;

/** Endpoints open to everybody: conference info, paper submission, registration and the published programme. */
@RestController
@RequestMapping("/api")
public class PublicController {

    public record PasswordRequest(String password) {}

    private final CorgaProperties props;
    private final PeopleRepository people;
    private final PaperService papers;
    private final RegistrationService registrations;
    private final ProgrammeService programme;
    private final ProgrammeRepository programmeRepo;

    public PublicController(CorgaProperties props, PeopleRepository people, PaperService papers,
            RegistrationService registrations, ProgrammeService programme, ProgrammeRepository programmeRepo) {
        this.props = props;
        this.people = people;
        this.papers = papers;
        this.registrations = registrations;
        this.programme = programme;
        this.programmeRepo = programmeRepo;
    }

    @GetMapping("/config")
    public Map<String, Object> config() {
        var c = props.conference();
        return Map.ofEntries(Map.entry("name", c.name()), Map.entry("organizingInstitution",
                c.organizingInstitution()), Map.entry("place", c.place()), Map.entry("time", c.time()),
                Map.entry("deadlineForPaperSubmissions", c.deadlineForPaperSubmissions()),
                Map.entry("deadlineForReviews", c.deadlineForReviews()),
                Map.entry("notificationOfAcceptance", c.notificationOfAcceptance()),
                Map.entry("registrationFee", c.registrationFee()),
                Map.entry("registrationFeeStudent", c.registrationFeeStudent()),
                Map.entry("submissionsOpen", papers.submissionsOpen()),
                Map.entry("paymentMethods", c.paymentMethods()),
                Map.entry("registrationOptions", c.registrationOptions()),
                Map.entry("contactEmail", props.mail().administrator()),
                Map.entry("allowedFileExtensions", props.upload().allowedExtensions()));
    }

    @GetMapping("/countries")
    public List<Country> countries() {
        return people.countries();
    }

    @PostMapping(path = "/papers", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Paper submit(@RequestPart("data") @Valid SubmissionRequest data,
            @RequestPart("file") MultipartFile file) throws IOException {
        return papers.submit(data, file);
    }

    @PostMapping("/papers/access")
    public PaperAccess access(@RequestBody PasswordRequest req) {
        if (req.password() == null || req.password().isBlank()) {
            throw new IllegalArgumentException("Please enter your password.");
        }
        return papers.access(req.password());
    }

    @PutMapping(path = "/papers/{id}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Paper update(@PathVariable int id, @RequestHeader("X-Paper-Password") String password,
            @RequestPart("data") @Valid SubmissionRequest data,
            @RequestPart(value = "file", required = false) MultipartFile file) throws IOException {
        return papers.update(id, password, data, file);
    }

    @PostMapping("/registrations")
    public Person register(@RequestBody @Valid RegistrationRequest req) {
        return registrations.register(req);
    }

    @GetMapping("/programme")
    public ResponseEntity<Programme> published() throws IOException {
        Programme p = programme.published();
        return p == null ? ResponseEntity.noContent().build() : ResponseEntity.ok(p);
    }

    /** Abstract of a programme entry (target of the "details" link on the programme page). */
    @GetMapping("/programme/entries/{id}")
    public EntryDetails entry(@PathVariable int id) {
        return programmeRepo.details(id).orElseThrow(NoSuchElementException::new);
    }
}
