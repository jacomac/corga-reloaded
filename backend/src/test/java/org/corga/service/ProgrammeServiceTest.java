package org.corga.service;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

import org.corga.config.CorgaProperties;
import org.corga.model.Models.Programme;
import org.corga.repo.ProgrammeRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import com.fasterxml.jackson.databind.ObjectMapper;

class ProgrammeServiceTest {

    @TempDir Path directory;
    private LiveUpdates updates;
    private ObjectMapper mapper;
    private ProgrammeService service;

    @BeforeEach
    void setUp() {
        var repo = mock(ProgrammeRepository.class);
        when(repo.entries()).thenReturn(List.of());
        when(repo.days()).thenReturn(List.of());
        var props = mock(CorgaProperties.class);
        when(props.conference()).thenReturn(new CorgaProperties.Conference(
                "Conference", "Organiser", "Berlin", "June 2027",
                "", "", "", "", "", List.of(), List.of()));
        var files = mock(FileStorageService.class);
        when(files.programmeSnapshot()).thenReturn(directory.resolve("published_programme.json"));
        updates = mock(LiveUpdates.class);
        mapper = mock(ObjectMapper.class);
        service = new ProgrammeService(repo, files, props, mapper, updates);
    }

    @Test
    void doesNotNotifyClientsWhenPublishingFails() throws IOException {
        doThrow(new IOException("Cannot write snapshot")).when(mapper).writeValue(any(File.class), any(Programme.class));

        assertThrows(IOException.class, () -> service.publish());
        verifyNoInteractions(updates);
    }

    @Test
    void doesNotNotifyClientsWhenUnpublishingFails() throws IOException {
        var snapshot = Files.createDirectory(directory.resolve("published_programme.json"));
        Files.writeString(snapshot.resolve("unexpected-file"), "data");

        assertThrows(IOException.class, () -> service.unpublish());
        verifyNoInteractions(updates);
    }
}
