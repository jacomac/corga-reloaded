package org.corga.web;

import java.io.IOException;
import java.util.List;
import java.util.NoSuchElementException;

import org.corga.model.Models;
import org.corga.model.Models.Paper;
import org.corga.model.Models.Question;
import org.corga.model.Models.ReviewForm;
import org.corga.model.Models.ReviewSubmission;
import org.corga.model.Models.ReviewerPaper;
import org.corga.repo.PaperRepository;
import org.corga.repo.PeopleRepository;
import org.corga.repo.ReviewRepository;
import org.corga.service.FileStorageService;
import org.corga.service.TokenService;
import org.springframework.core.io.Resource;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;

/** Reviewer area; every call is authorised by the signed token that came with the invitation mail. */
@RestController
@RequestMapping("/api/review")
public class ReviewController {

    public record PaperReview(Paper paper, ReviewForm form, List<Question> questions) {}

    private final TokenService tokens;
    private final PeopleRepository people;
    private final PaperRepository papers;
    private final ReviewRepository reviews;
    private final FileStorageService files;

    public ReviewController(TokenService tokens, PeopleRepository people, PaperRepository papers,
            ReviewRepository reviews, FileStorageService files) {
        this.tokens = tokens;
        this.people = people;
        this.papers = papers;
        this.reviews = reviews;
        this.files = files;
    }

    private void authorise(int reviewerId, String token) {
        if (!tokens.verifyReviewerToken(reviewerId, token) || !people.hasRole(reviewerId, Models.ROLE_REVIEWER)) {
            throw new SecurityException("Invalid or expired review link.");
        }
    }

    @GetMapping("/{reviewerId}/papers")
    public List<ReviewerPaper> myPapers(@PathVariable int reviewerId,
            @RequestHeader("X-Review-Token") String token) {
        authorise(reviewerId, token);
        return reviews.papersOfReviewer(reviewerId);
    }

    @GetMapping("/{reviewerId}/papers/{paperId}")
    public PaperReview form(@PathVariable int reviewerId, @PathVariable int paperId,
            @RequestHeader("X-Review-Token") String token) {
        authorise(reviewerId, token);
        ReviewForm form = reviews.form(reviewerId, paperId).orElseThrow(NoSuchElementException::new);
        Paper paper = papers.find(paperId).orElseThrow(NoSuchElementException::new);
        return new PaperReview(paper, form, reviews.questions());
    }

    @PutMapping("/{reviewerId}/papers/{paperId}")
    public ReviewForm save(@PathVariable int reviewerId, @PathVariable int paperId,
            @RequestHeader("X-Review-Token") String token, @RequestBody @Valid ReviewSubmission submission) {
        authorise(reviewerId, token);
        ReviewForm form = reviews.form(reviewerId, paperId).orElseThrow(NoSuchElementException::new);
        if (form.progressStatusId() == Models.STATUS_COMPLETED) {
            throw new IllegalArgumentException("This review has already been completed and cannot be changed.");
        }
        reviews.save(form.reviewId(), submission);
        return reviews.form(reviewerId, paperId).orElseThrow();
    }

    /** The file is fetched with a query parameter because browsers cannot send headers on plain downloads. */
    @GetMapping("/{reviewerId}/papers/{paperId}/file")
    public ResponseEntity<Resource> file(@PathVariable int reviewerId, @PathVariable int paperId,
            @RequestParam("token") String token) throws IOException {
        authorise(reviewerId, token);
        reviews.findReviewId(reviewerId, paperId).orElseThrow(() -> new SecurityException("Paper not assigned."));
        Paper paper = papers.find(paperId).orElseThrow(NoSuchElementException::new);
        return FileResponses.file(files.paperPath(paper.paperFile()).orElseThrow(NoSuchElementException::new));
    }
}
