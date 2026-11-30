package org.corga.web;

import java.io.IOException;
import java.util.List;
import java.util.Map;

import org.corga.model.Models.Day;
import org.corga.model.Models.InvitedSpeech;
import org.corga.model.Models.InvitedSpeechInput;
import org.corga.model.Models.NewProgrammeEntry;
import org.corga.model.Models.PotentialEntry;
import org.corga.model.Models.Programme;
import org.corga.model.Models.ProgrammeEntryUpdate;
import org.corga.repo.ProgrammeRepository;
import org.corga.service.ProgrammeService;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;

/** Backend of the programme publisher (formerly a Java Web Start Swing application). */
@RestController
@RequestMapping("/api/admin/programme")
public class ProgrammeAdminController {

    public record HeadingRequest(String name, String heading) {}

    private final ProgrammeRepository repo;
    private final ProgrammeService service;

    public ProgrammeAdminController(ProgrammeRepository repo, ProgrammeService service) {
        this.repo = repo;
        this.service = service;
    }

    /** Live state of the programme (the "preview"). */
    @GetMapping
    public Programme preview() {
        return service.preview();
    }

    @GetMapping("/potential-entries")
    public List<PotentialEntry> potential() {
        return repo.potentialEntries();
    }

    @PostMapping("/entries")
    public Programme add(@RequestBody @Valid NewProgrammeEntry entry) {
        repo.add(entry);
        return service.preview();
    }

    @PutMapping("/entries/{id}")
    public Programme update(@PathVariable int id, @RequestBody ProgrammeEntryUpdate update) {
        repo.update(id, update);
        return service.preview();
    }

    @DeleteMapping("/entries/{id}")
    public Programme delete(@PathVariable int id) {
        repo.delete(id);
        return service.preview();
    }

    @PutMapping("/days/{id}")
    public List<Day> heading(@PathVariable int id, @RequestBody HeadingRequest r) {
        repo.setHeading(id, r.name(), r.heading());
        return repo.days();
    }

    @PostMapping("/publish")
    public Programme publish() throws IOException {
        return service.publish();
    }

    @DeleteMapping("/publish")
    public void unpublish() throws IOException {
        service.unpublish();
    }

    @GetMapping("/published")
    public Map<String, Object> publishedState() throws IOException {
        return Map.of("published", service.published() != null);
    }

    // ---- invited speeches
    @GetMapping("/speeches")
    public List<InvitedSpeech> speeches() {
        return repo.speeches();
    }

    @PostMapping("/speeches")
    public List<InvitedSpeech> createSpeech(@RequestBody @Valid InvitedSpeechInput in) {
        repo.createSpeech(in);
        return repo.speeches();
    }

    @PutMapping("/speeches/{id}")
    public List<InvitedSpeech> updateSpeech(@PathVariable int id, @RequestBody @Valid InvitedSpeechInput in) {
        repo.updateSpeech(id, in);
        return repo.speeches();
    }

    @DeleteMapping("/speeches/{id}")
    public List<InvitedSpeech> deleteSpeech(@PathVariable int id) {
        repo.deleteSpeech(id);
        return repo.speeches();
    }
}
