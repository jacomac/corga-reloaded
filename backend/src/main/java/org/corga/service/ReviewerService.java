package org.corga.service;

import java.util.List;
import java.util.Map;

import org.corga.config.CorgaProperties;
import org.corga.model.Models;
import org.corga.model.Models.Person;
import org.corga.model.Models.PersonInput;
import org.corga.model.Models.Reviewer;
import org.corga.repo.PeopleRepository;
import org.corga.repo.ReviewRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ReviewerService {

    public static final String NOTIFIED = "notified";

    private final PeopleRepository people;
    private final ReviewRepository reviews;
    private final TokenService tokens;
    private final MailService mail;
    private final CorgaProperties props;

    public ReviewerService(PeopleRepository people, ReviewRepository reviews, TokenService tokens, MailService mail,
            CorgaProperties props) {
        this.people = people;
        this.reviews = reviews;
        this.tokens = tokens;
        this.mail = mail;
        this.props = props;
    }

    @Transactional
    public Reviewer create(PersonInput in) {
        Person existing = people.findByEmail(in.email()).orElse(null);
        int id;
        if (existing != null) {
            id = existing.personId();
        } else {
            id = people.insert(in, null);
        }
        people.addRole(id, Models.ROLE_REVIEWER, null);
        return people.reviewers().stream().filter(r -> r.personId() == id).findFirst().orElseThrow();
    }

    @Transactional
    public void delete(int reviewerId) {
        people.removeRole(reviewerId, Models.ROLE_REVIEWER);
        // review assignments of a person who is no longer a reviewer make no sense
        reviews.papersOfReviewer(reviewerId).forEach(rp -> reviews.unassign(reviewerId, rp.paper().paperId()));
        if (people.roles(reviewerId).isEmpty()) {
            people.delete(reviewerId);
        }
    }

    public String reviewLink(int reviewerId) {
        return props.deploymentUrl() + "/review/" + reviewerId + "?token=" + tokens.reviewerToken(reviewerId);
    }

    /** Sends the review invitation (with the tamper-proof link) to each reviewer; returns the notified ids. */
    @Transactional
    public List<Integer> notifyReviewers(List<Integer> reviewerIds) {
        var c = props.conference();
        for (int id : reviewerIds) {
            Person r = people.find(id).filter(p -> people.hasRole(p.personId(), Models.ROLE_REVIEWER))
                    .orElseThrow(() -> new IllegalArgumentException("No reviewer with id " + id));
            String text = MailService.fill("""
                    Dear ##first## ##last##,

                    You are being asked to review one or more papers for the ##conference##.
                    For this, please visit the following link:

                    ##link##

                    Please make it possible for us to keep the time-line and finish your review by
                    ##deadline##.

                    Thank you,

                    The Organizers
                    <##admin##>
                    """, Map.of("first", r.firstName(), "last", r.lastName(), "conference", c.name(),
                    "link", reviewLink(id), "deadline", c.deadlineForReviews(),
                    "admin", props.mail().administrator()));
            mail.send(r.email(), "Please review paper(s) for the " + c.name(), text);
            people.setRoleStatus(id, Models.ROLE_REVIEWER, NOTIFIED);
        }
        return reviewerIds;
    }
}
