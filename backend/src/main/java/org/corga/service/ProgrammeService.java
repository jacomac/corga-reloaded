package org.corga.service;

import java.io.IOException;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.corga.config.CorgaProperties;
import org.corga.model.Models.Day;
import org.corga.model.Models.Programme;
import org.corga.model.Models.ProgrammeDay;
import org.corga.model.Models.ProgrammeEntry;
import org.corga.repo.ProgrammeRepository;
import org.springframework.stereotype.Service;

import com.fasterxml.jackson.databind.ObjectMapper;

/**
 * The legacy programme publisher rendered a preview page and a published page. Here the programme is always editable
 * in the database; "publish" stores a snapshot which the public site serves, "preview" renders the live state.
 */
@Service
public class ProgrammeService {

    private final ProgrammeRepository repo;
    private final FileStorageService files;
    private final CorgaProperties props;
    private final ObjectMapper mapper;
    private final LiveUpdates updates;

    public ProgrammeService(ProgrammeRepository repo, FileStorageService files, CorgaProperties props,
            ObjectMapper mapper, LiveUpdates updates) {
        this.repo = repo;
        this.files = files;
        this.props = props;
        this.mapper = mapper;
        this.updates = updates;
    }

    public Programme preview() {
        List<ProgrammeEntry> entries = repo.entries();
        Map<Integer, List<ProgrammeEntry>> byDay = entries.stream()
                .collect(Collectors.groupingBy(ProgrammeEntry::dayId));
        List<ProgrammeDay> days = new ArrayList<>();
        for (Day d : repo.days()) {
            days.add(new ProgrammeDay(d, byDay.getOrDefault(d.dayId(), List.of())));
        }
        var c = props.conference();
        return new Programme(c.name(), c.time(), c.place(), days, Files.isRegularFile(files.programmeSnapshot()));
    }

    public Programme publish() throws IOException {
        Programme live = preview();
        Programme snapshot = new Programme(live.conferenceName(), live.conferenceTime(), live.place(),
                live.days(), true);
        mapper.writeValue(files.programmeSnapshot().toFile(), snapshot);
        updates.changed("programme");
        return snapshot;
    }

    /** The published snapshot, or null when nothing has been published yet. */
    public Programme published() throws IOException {
        var f = files.programmeSnapshot();
        return Files.isRegularFile(f) ? mapper.readValue(f.toFile(), Programme.class) : null;
    }

    public void unpublish() throws IOException {
        Files.deleteIfExists(files.programmeSnapshot());
        updates.changed("programme");
    }
}
