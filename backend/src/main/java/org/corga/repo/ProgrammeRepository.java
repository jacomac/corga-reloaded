package org.corga.repo;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import org.corga.model.Models.Day;
import org.corga.model.Models.EntryDetails;
import org.corga.model.Models.InvitedSpeech;
import org.corga.model.Models.InvitedSpeechInput;
import org.corga.model.Models.NewProgrammeEntry;
import org.corga.model.Models.PotentialEntry;
import org.corga.model.Models.ProgrammeEntry;
import org.corga.model.Models.ProgrammeEntryUpdate;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class ProgrammeRepository {

    public static final String TYPE_PAPER = "paper";
    public static final String TYPE_SPEECH = "invited_speech";
    public static final String TYPE_BREAK = "break";

    private static final int PRESENTER_MAX = 50;

    private final NamedParameterJdbcTemplate jdbc;

    public ProgrammeRepository(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    // ---- days
    public List<Day> days() {
        return jdbc.query("SELECT dayId, name, heading FROM days ORDER BY dayId",
                (rs, i) -> new Day(rs.getInt("dayId"), rs.getString("name"), rs.getString("heading")));
    }

    public int firstDayId() {
        List<Day> d = days();
        if (d.isEmpty()) {
            return Sql.insert(jdbc, "INSERT INTO days (name) VALUES (:n)", Sql.params().addValue("n", "day 1"));
        }
        return d.get(0).dayId();
    }

    public void setHeading(int dayId, String name, String heading) {
        jdbc.update("UPDATE days SET name = :n, heading = :h WHERE dayId = :id", Sql.params()
                .addValue("n", name == null || name.isBlank() ? "day " + dayId : name)
                .addValue("h", Sql.blankToNull(heading)).addValue("id", dayId));
    }

    // ---- entries
    public List<ProgrammeEntry> entries() {
        int defaultDay = firstDayId();
        return jdbc.query("SELECT pr.programmeEntryId, pr.from_, pr.to_, pr.presenter, pr.title, pr.entry_type,"
                + " pr.ref_id, pr.day_id, pa.authors, sp.speakers FROM programme pr"
                + " LEFT JOIN papers pa ON pr.entry_type = 'paper' AND pr.ref_id = pa.paperId"
                + " LEFT JOIN invited_speeches sp ON pr.entry_type = 'invited_speech' AND pr.ref_id = sp.speechId"
                + " ORDER BY pr.from_, pr.programmeEntryId", (rs, i) -> {
                    String stored = rs.getString("presenter");
                    String full = TYPE_PAPER.equals(rs.getString("entry_type")) ? rs.getString("authors")
                            : rs.getString("speakers");
                    String presenter = stored;
                    if (full != null && (stored == null || full.startsWith(stored))) {
                        presenter = full;
                    }
                    int ref = rs.getInt("ref_id");
                    boolean noRef = rs.wasNull();
                    int day = rs.getInt("day_id");
                    return new ProgrammeEntry(rs.getInt("programmeEntryId"), Sql.hm(rs.getTime("from_")),
                            Sql.hm(rs.getTime("to_")), presenter, rs.getString("title"), rs.getString("entry_type"),
                            noRef ? null : ref, rs.wasNull() ? defaultDay : day);
                });
    }

    public List<PotentialEntry> potentialEntries() {
        List<PotentialEntry> out = new ArrayList<>();
        out.addAll(jdbc.query("SELECT paperId, authors, title FROM papers WHERE paperId NOT IN"
                + " (SELECT ref_id FROM programme WHERE entry_type = 'paper' AND ref_id IS NOT NULL)"
                + " ORDER BY title", (rs, i) -> new PotentialEntry(rs.getInt("paperId"), TYPE_PAPER,
                        rs.getString("title"), rs.getString("authors"))));
        out.addAll(jdbc.query("SELECT speechId, speakers, title FROM invited_speeches WHERE speechId NOT IN"
                + " (SELECT ref_id FROM programme WHERE entry_type = 'invited_speech' AND ref_id IS NOT NULL)"
                + " ORDER BY title", (rs, i) -> new PotentialEntry(rs.getInt("speechId"), TYPE_SPEECH,
                        rs.getString("title"), rs.getString("speakers"))));
        out.addAll(jdbc.query("SELECT id, break_name FROM k_breaks ORDER BY break_name",
                (rs, i) -> new PotentialEntry(rs.getInt("id"), TYPE_BREAK, rs.getString("break_name"), "")));
        return out;
    }

    public int add(NewProgrammeEntry n) {
        String presenter;
        String title;
        switch (n.type()) {
            case TYPE_PAPER -> {
                var row = jdbc.queryForMap("SELECT authors, title FROM papers WHERE paperId = :id",
                        Sql.params().addValue("id", n.refId()));
                presenter = (String) row.get("authors");
                title = (String) row.get("title");
            }
            case TYPE_SPEECH -> {
                var row = jdbc.queryForMap("SELECT speakers, title FROM invited_speeches WHERE speechId = :id",
                        Sql.params().addValue("id", n.refId()));
                presenter = (String) row.get("speakers");
                title = (String) row.get("title");
            }
            case TYPE_BREAK -> {
                var row = jdbc.queryForMap("SELECT break_name FROM k_breaks WHERE id = :id",
                        Sql.params().addValue("id", n.refId()));
                presenter = "";
                title = (String) row.get("break_name");
            }
            default -> throw new IllegalArgumentException("Unknown entry type " + n.type());
        }
        return Sql.insert(jdbc, "INSERT INTO programme (from_, to_, presenter, title, entry_type, ref_id, day_id)"
                + " VALUES (:from, :to, :presenter, :title, :type, :ref, :day)",
                Sql.params().addValue("from", Sql.time(n.from())).addValue("to", Sql.time(n.to()))
                        .addValue("presenter", cut(presenter)).addValue("title", title)
                        .addValue("type", n.type()).addValue("ref", n.refId()).addValue("day", firstDayId()));
    }

    public void update(int id, ProgrammeEntryUpdate u) {
        var p = Sql.params().addValue("id", id);
        if (u.from() != null) {
            jdbc.update("UPDATE programme SET from_ = :v WHERE programmeEntryId = :id",
                    p.addValue("v", Sql.time(u.from())));
        }
        if (u.to() != null) {
            jdbc.update("UPDATE programme SET to_ = :v WHERE programmeEntryId = :id",
                    p.addValue("v", Sql.time(u.to())));
        }
        if (u.presenter() != null) {
            jdbc.update("UPDATE programme SET presenter = :v WHERE programmeEntryId = :id",
                    p.addValue("v", cut(u.presenter())));
        }
        if (u.title() != null && !u.title().isBlank()) {
            jdbc.update("UPDATE programme SET title = :v WHERE programmeEntryId = :id", p.addValue("v", u.title()));
        }
    }

    public void delete(int id) {
        jdbc.update("DELETE FROM programme WHERE programmeEntryId = :id", Sql.params().addValue("id", id));
    }

    public Optional<EntryDetails> details(int entryId) {
        return jdbc.query("SELECT entry_type, ref_id, title, presenter, speech_abstract FROM programme"
                + " WHERE programmeEntryId = :id", Sql.params().addValue("id", entryId), (rs, i) -> {
                    String type = rs.getString("entry_type");
                    int ref = rs.getInt("ref_id");
                    String title = rs.getString("title");
                    String presenter = rs.getString("presenter");
                    String abs = rs.getString("speech_abstract");
                    if (TYPE_PAPER.equals(type)) {
                        var row = jdbc.queryForList("SELECT authors, paper_abstract FROM papers WHERE paperId = :id",
                                Sql.params().addValue("id", ref));
                        if (!row.isEmpty()) {
                            presenter = (String) row.get(0).get("authors");
                            abs = String.valueOf(row.get(0).get("paper_abstract"));
                        }
                    } else if (TYPE_SPEECH.equals(type)) {
                        var row = jdbc.queryForList("SELECT speakers, speech_abstract FROM invited_speeches"
                                + " WHERE speechId = :id", Sql.params().addValue("id", ref));
                        if (!row.isEmpty()) {
                            presenter = (String) row.get(0).get("speakers");
                            abs = (String) row.get(0).get("speech_abstract");
                        }
                    }
                    return new EntryDetails(type, title, presenter, abs);
                }).stream().findFirst();
    }

    // ---- invited speeches
    public List<InvitedSpeech> speeches() {
        return jdbc.query("SELECT s.speechId, s.title, s.speakers, s.speech_abstract, s.contact_person_id, p.email"
                + " FROM invited_speeches s LEFT JOIN people p ON s.contact_person_id = p.personId"
                + " ORDER BY s.speechId", (rs, i) -> {
                    int c = rs.getInt("contact_person_id");
                    return new InvitedSpeech(rs.getInt("speechId"), rs.getString("title"),
                            rs.getString("speakers"), rs.getString("speech_abstract"), rs.wasNull() ? null : c,
                            rs.getString("email"));
                });
    }

    public int createSpeech(InvitedSpeechInput in) {
        return Sql.insert(jdbc, "INSERT INTO invited_speeches (speakers, title, speech_abstract, contact_person_id)"
                + " VALUES (:sp, :t, :a, :c)", speechParams(in));
    }

    public void updateSpeech(int id, InvitedSpeechInput in) {
        jdbc.update("UPDATE invited_speeches SET speakers = :sp, title = :t, speech_abstract = :a,"
                + " contact_person_id = :c WHERE speechId = :id", speechParams(in).addValue("id", id));
    }

    public void deleteSpeech(int id) {
        var p = Sql.params().addValue("id", id);
        jdbc.update("DELETE FROM programme WHERE entry_type = 'invited_speech' AND ref_id = :id", p);
        jdbc.update("DELETE FROM invited_speeches WHERE speechId = :id", p);
    }

    private org.springframework.jdbc.core.namedparam.MapSqlParameterSource speechParams(InvitedSpeechInput in) {
        Integer contact = null;
        if (in.contactEmail() != null && !in.contactEmail().isBlank()) {
            contact = jdbc.queryForList("SELECT personId FROM people WHERE LOWER(email) = :e ORDER BY personId",
                    Sql.params().addValue("e", in.contactEmail().trim().toLowerCase()), Integer.class).stream()
                    .findFirst().orElseThrow(() -> new IllegalArgumentException(
                            "No person is registered with the e-mail address " + in.contactEmail()));
        }
        return Sql.params().addValue("sp", cut(in.speakers())).addValue("t", in.title())
                .addValue("a", Sql.blankToNull(in.speechAbstract())).addValue("c", contact);
    }

    private static String cut(String s) {
        if (s == null) {
            return null;
        }
        return s.length() <= PRESENTER_MAX ? s : s.substring(0, PRESENTER_MAX);
    }
}
