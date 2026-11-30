package org.corga.repo;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import org.corga.model.Models.Paper;
import org.corga.model.Models.PaperInput;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class PaperRepository {

    private static final String SELECT = "SELECT paperId, authors, title, acronym, paper_abstract, submission_time,"
            + " submitting_person_id, paper_file, last_update FROM papers";

    private final NamedParameterJdbcTemplate jdbc;

    public PaperRepository(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    private static Paper map(ResultSet rs, int i) throws SQLException {
        return new Paper(rs.getInt("paperId"), rs.getString("authors"), rs.getString("title"),
                rs.getString("acronym"), rs.getString("paper_abstract"), Sql.ldt(rs.getTimestamp("submission_time")),
                rs.getInt("submitting_person_id"), rs.getString("paper_file"),
                Sql.ldt(rs.getTimestamp("last_update")));
    }

    public int insert(int personId, PaperInput p, String fileName, String storedPassword) {
        Timestamp now = Timestamp.valueOf(LocalDateTime.now());
        return Sql.insert(jdbc, "INSERT INTO papers (authors, title, acronym, paper_abstract, submission_time,"
                + " submitting_person_id, paper_file, last_update, password)"
                + " VALUES (:authors, :title, :acronym, :abstract, :now, :person, :file, :now, :pw)",
                Sql.params().addValue("authors", p.authors()).addValue("title", p.title())
                        .addValue("acronym", Sql.blankToNull(p.acronym())).addValue("abstract", p.paperAbstract())
                        .addValue("now", now).addValue("person", personId).addValue("file", fileName)
                        .addValue("pw", storedPassword));
    }

    /** Updates the metadata; a null fileName keeps the previously uploaded file. */
    public void update(int paperId, PaperInput p, String fileName) {
        jdbc.update("UPDATE papers SET authors = :authors, title = :title, acronym = :acronym,"
                + " paper_abstract = :abstract, last_update = :now WHERE paperId = :id",
                Sql.params().addValue("authors", p.authors()).addValue("title", p.title())
                        .addValue("acronym", Sql.blankToNull(p.acronym())).addValue("abstract", p.paperAbstract())
                        .addValue("now", Timestamp.valueOf(LocalDateTime.now())).addValue("id", paperId));
        if (fileName != null) {
            jdbc.update("UPDATE papers SET paper_file = :f WHERE paperId = :id",
                    Sql.params().addValue("f", fileName).addValue("id", paperId));
        }
    }

    public Optional<Paper> find(int paperId) {
        return jdbc.query(SELECT + " WHERE paperId = :id", Sql.params().addValue("id", paperId), PaperRepository::map)
                .stream().findFirst();
    }

    public List<Paper> findAll() {
        return jdbc.query(SELECT + " ORDER BY paperId", PaperRepository::map);
    }

    /** @param candidates the stored representations that may match the password (hashed and legacy plain text) */
    public Optional<Paper> findByPassword(List<String> candidates) {
        return jdbc.query(SELECT + " WHERE password IN (:pw)", Sql.params().addValue("pw", candidates),
                PaperRepository::map).stream().findFirst();
    }

    public void delete(int paperId) {
        var p = Sql.params().addValue("id", paperId);
        jdbc.update("DELETE FROM review_values WHERE review_id IN (SELECT id FROM review WHERE paper_id = :id)", p);
        jdbc.update("DELETE FROM review WHERE paper_id = :id", p);
        jdbc.update("DELETE FROM programme WHERE entry_type = 'paper' AND ref_id = :id", p);
        jdbc.update("DELETE FROM papers WHERE paperId = :id", p);
    }
}
