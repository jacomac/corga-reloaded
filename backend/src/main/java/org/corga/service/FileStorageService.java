package org.corga.service;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.Optional;

import org.corga.config.CorgaProperties;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

@Service
public class FileStorageService {

    private static final DateTimeFormatter PREFIX = DateTimeFormatter.ofPattern("MM.dd_H.m_");

    private final Path root;
    private final CorgaProperties props;

    public FileStorageService(CorgaProperties props) throws IOException {
        this.props = props;
        this.root = Path.of(props.storage().directory()).toAbsolutePath().normalize();
        Files.createDirectories(papersDir());
    }

    private Path papersDir() {
        return root.resolve("submitted_papers");
    }

    public Path rootDir() {
        return root;
    }

    /** Validates and stores an uploaded paper; returns the stored file name (the value kept in papers.paper_file). */
    public String storePaper(MultipartFile file) throws IOException {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Please select the paper file to upload.");
        }
        String original = file.getOriginalFilename() == null ? "paper" : Path.of(file.getOriginalFilename())
                .getFileName().toString();
        String ext = original.contains(".") ? original.substring(original.lastIndexOf('.') + 1)
                .toLowerCase(Locale.ROOT) : "";
        if (!props.upload().allowedExtensions().contains(ext)) {
            throw new IllegalArgumentException("File type ." + ext + " is not allowed. Allowed: "
                    + String.join(", ", props.upload().allowedExtensions()));
        }
        String name = LocalDateTime.now().format(PREFIX) + original.replaceAll("[^a-zA-Z0-9.]", "-");
        Files.copy(file.getInputStream(), papersDir().resolve(name), StandardCopyOption.REPLACE_EXISTING);
        return name;
    }

    public Optional<Path> paperPath(String storedName) {
        Path p = papersDir().resolve(storedName).normalize();
        return p.startsWith(papersDir()) && Files.isRegularFile(p) ? Optional.of(p) : Optional.empty();
    }

    public void deletePaper(String storedName) {
        paperPath(storedName).ifPresent(p -> {
            try {
                Files.deleteIfExists(p);
            } catch (IOException e) {
                // best effort
            }
        });
    }

    public Path programmeSnapshot() {
        return root.resolve("published_programme.json");
    }
}
