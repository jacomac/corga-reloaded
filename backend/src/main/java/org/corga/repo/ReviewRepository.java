package org.corga.repo;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.corga.model.Models;
import org.corga.model.Models.Paper;
import org.corga.model.Models.PredefinedAnswer;
import org.corga.model.Models.Question;
import org.corga.model.Models.RankingRow;
import org.corga.model.Models.ReviewAnswer;
import org.corga.model.Models.ReviewForm;
import org.corga.model.Models.ReviewSubmission;
import org.corga.model.Models.ReviewSummary;
import org.corga.model.Models.ReviewerPaper;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

@Repository
public class ReviewRepository {

    private final NamedParameterJdbcTemplate jdbc;
    private final PaperRepository papers;

    public ReviewRepository(NamedParameterJdbcTemplate jdbc, PaperRepository papers) {
        this.jdbc = jdbc;
        this.papers = papers;
    }

    public List<Question> questions() {
        Map<Integer, Question> byId = new LinkedHashMap<>();
        jdbc.query("SELECT id, question FROM review_questions ORDER BY id", rs -> {
            byId.put(rs.getInt("id"), new Question(rs.getInt("id"), rs.getString("question"), new ArrayList<>()));
        });
        jdbc.query("SELECT id, question_id, answer FROM review_predefinedAnswersToQuestions ORDER BY id", rs -> {
            Question q = byId.get(rs.getInt("question_id"));
            if (q != null) {
                q.answers().add(new PredefinedAnswer(rs.getInt("id"), rs.getString("answer")));
            }
        });
        return new ArrayList<>(byId.values());
    }

    public Optional<Integer> findReviewId(int reviewerId, int paperId) {
        return jdbc.queryForList("SELECT id FROM review WHERE reviewer_id = :r AND paper_id = :p",
                Sql.params().addValue("r", reviewerId).addValue("p", paperId), Integer.class).stream().findFirst();
    }

    public int assign(int reviewerId, int paperId) {
        return findReviewId(reviewerId, paperId).orElseGet(() -> Sql.insert(jdbc,
                "INSERT INTO review (reviewer_id, paper_id, progress_status_id) VALUES (:r, :p, :s)",
                Sql.params().addValue("r", reviewerId).addValue("p", paperId)
                        .addValue("s", Models.STATUS_PENDING)));
    }

    @Transactional
    public void unassign(int reviewerId, int paperId) {
        var p = Sql.params().addValue("r", reviewerId).addValue("p", paperId);
        jdbc.update("DELETE FROM review_values WHERE review_id IN"
                + " (SELECT id FROM review WHERE reviewer_id = :r AND paper_id = :p)", p);
        jdbc.update("DELETE FROM review WHERE reviewer_id = :r AND paper_id = :p", p);
    }

    public List<ReviewSummary> reviewsOfPaper(int paperId) {
        return jdbc.query("SELECT r.id, r.reviewer_id, p.firstName, p.lastName, r.progress_status_id, s.status,"
                + " r.overall_grade FROM review r INNER JOIN people p ON r.reviewer_id = p.personId"
                + " INNER JOIN k_progress_stati s ON r.progress_status_id = s.id WHERE r.paper_id = :p ORDER BY r.id",
                Sql.params().addValue("p", paperId), (rs, i) -> {
                    int grade = rs.getInt("overall_grade");
                    return new ReviewSummary(rs.getInt("id"), rs.getInt("reviewer_id"),
                            rs.getString("firstName") + " " + rs.getString("lastName"),
                            rs.getInt("progress_status_id"), rs.getString("status"), rs.wasNull() ? null : grade);
                });
    }

    public List<ReviewerPaper> papersOfReviewer(int reviewerId) {
        return jdbc.query("SELECT r.id, r.paper_id, r.progress_status_id, s.status FROM review r"
                + " INNER JOIN k_progress_stati s ON r.progress_status_id = s.id WHERE r.reviewer_id = :r"
                + " ORDER BY r.paper_id", Sql.params().addValue("r", reviewerId), (rs, i) -> {
                    Paper paper = papers.find(rs.getInt("paper_id")).orElse(null);
                    return new ReviewerPaper(paper, rs.getInt("id"), rs.getInt("progress_status_id"),
                            rs.getString("status"));
                }).stream().filter(rp -> rp.paper() != null).toList();
    }

    public Optional<ReviewForm> form(int reviewerId, int paperId) {
        return findReviewId(reviewerId, paperId).map(id -> {
            List<ReviewAnswer> answers = jdbc.query("SELECT question_id, answer_id_closed_question,"
                    + " answer_open_question FROM review_values WHERE review_id = :id ORDER BY id",
                    Sql.params().addValue("id", id), (rs, i) -> {
                        int a = rs.getInt("answer_id_closed_question");
                        return new ReviewAnswer(rs.getInt("question_id"), rs.wasNull() ? null : a,
                                rs.getString("answer_open_question"));
                    });
            return jdbc.queryForObject("SELECT progress_status_id, detailed_comments_to_the_author,"
                    + " additional_comments_to_the_organisers, overall_grade FROM review WHERE id = :id",
                    Sql.params().addValue("id", id), (rs, i) -> {
                        int g = rs.getInt("overall_grade");
                        return new ReviewForm(id, paperId, rs.getInt("progress_status_id"),
                                rs.getString("detailed_comments_to_the_author"),
                                rs.getString("additional_comments_to_the_organisers"), rs.wasNull() ? null : g,
                                answers);
                    });
        });
    }

    @Transactional
    public void save(int reviewId, ReviewSubmission s) {
        jdbc.update("UPDATE review SET detailed_comments_to_the_author = :a,"
                + " additional_comments_to_the_organisers = :o, overall_grade = :g, progress_status_id = :st"
                + " WHERE id = :id", Sql.params().addValue("a", s.detailedCommentsToTheAuthor())
                .addValue("o", s.additionalCommentsToTheOrganisers()).addValue("g", s.overallGrade())
                .addValue("st", Models.STATUS_COMPLETED).addValue("id", reviewId));
        jdbc.update("DELETE FROM review_values WHERE review_id = :id", Sql.params().addValue("id", reviewId));
        if (s.answers() == null) {
            return;
        }
        for (ReviewAnswer a : s.answers()) {
            jdbc.update("INSERT INTO review_values (answer_id_closed_question, answer_open_question, review_id,"
                    + " question_id) VALUES (:a, :t, :r, :q)", Sql.params().addValue("a", a.answerId())
                    .addValue("t", Sql.blankToNull(a.text())).addValue("r", reviewId)
                    .addValue("q", a.questionId()));
        }
    }

    public List<RankingRow> ranking() {
        return jdbc.query("SELECT p.paperId, p.title, s.status, r.overall_grade,"
                + " r.detailed_comments_to_the_author, r.additional_comments_to_the_organisers,"
                + " pe.firstName, pe.lastName FROM review r INNER JOIN k_progress_stati s ON r.progress_status_id = s.id"
                + " INNER JOIN papers p ON r.paper_id = p.paperId INNER JOIN people pe ON r.reviewer_id = pe.personId"
                + " ORDER BY p.paperId, r.id", (rs, i) -> {
                    int g = rs.getInt("overall_grade");
                    return new RankingRow(rs.getInt("paperId"), rs.getString("title"), rs.getString("status"),
                            rs.wasNull() ? null : g, rs.getString("detailed_comments_to_the_author"),
                            rs.getString("additional_comments_to_the_organisers"),
                            rs.getString("firstName") + " " + rs.getString("lastName"));
                });
    }
}
