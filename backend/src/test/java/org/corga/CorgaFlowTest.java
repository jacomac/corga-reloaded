package org.corga;

import static org.hamcrest.Matchers.greaterThan;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.doReturn;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.request;

import java.util.Optional;

import org.corga.repo.PaperRepository;
import org.corga.service.TokenService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import com.fasterxml.jackson.databind.ObjectMapper;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:hsqldb:mem:corgatest",
        "corga.storage.directory=target/test-files",
        "corga.security.admin-password=secret",
        "corga.conference.deadline-for-paper-submissions=2099-12-31"})
@AutoConfigureMockMvc
class CorgaFlowTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired TokenService tokens;
    @Autowired JdbcTemplate jdbc;
    @MockitoSpyBean PaperRepository papers;

    private static final String PERSON = """
            {"firstName":"Ada","lastName":"Lovelace","organization":"Analytical Engines","streetPO":"Main St 1",
             "zipCode":"12345","city":"London","countryId":220,"email":"ada@example.org","gender":"female"}""";

    @Test
    void fullWorkflow() throws Exception {
        mvc.perform(get("/api/config")).andExpect(status().isOk())
                .andExpect(jsonPath("$.contactEmail").value("admin@example.org"))
                .andExpect(jsonPath("$.deadlineForPaperSubmissions").value("2099-12-31"))
                .andExpect(jsonPath("$.submissionsOpen").value(true));
        mvc.perform(get("/api/countries")).andExpect(status().isOk())
                .andExpect(jsonPath("$.length()", greaterThan(200)))
                .andExpect(jsonPath("$[?(@.country=='Angola')]").exists());
        mvc.perform(get("/api/admin/papers")).andExpect(status().isUnauthorized());

        // paper submission
        var data = new MockMultipartFile("data", "", MediaType.APPLICATION_JSON_VALUE, ("""
                {"person":%s,"paper":{"authors":"Ada Lovelace","title":"Notes on the Engine",
                 "paperAbstract":"An abstract","password":"abcd1234"},"dataProtectionAccepted":true}""".formatted(PERSON))
                .getBytes());
        var file = new MockMultipartFile("file", "paper.pdf", "application/pdf", "%PDF-1.4".getBytes());
        String res = mvc.perform(multipart("/api/papers").file(data).file(file)).andExpect(status().isOk())
                .andExpect(jsonPath("$.paperId").exists()).andReturn().getResponse().getContentAsString();
        int paperId = json.readTree(res).get("paperId").asInt();

        mvc.perform(multipart("/api/papers").file(data).file(file)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("This password is already in use, please choose another one."));
        mvc.perform(post("/api/papers/access").contentType(MediaType.APPLICATION_JSON)
                .content("{\"password\":\"abcd1234\"}")).andExpect(status().isOk())
                .andExpect(jsonPath("$.paper.title").value("Notes on the Engine"))
                .andExpect(jsonPath("$.person.firstName").value("Ada"));
        mvc.perform(post("/api/papers/access").contentType(MediaType.APPLICATION_JSON)
                .content("{\"password\":\"wrongpass\"}")).andExpect(status().isForbidden());
        var disallowed = new MockMultipartFile("file", "x.exe", "application/octet-stream", "x".getBytes());
        mvc.perform(multipart("/api/papers").file(data).file(disallowed)).andExpect(status().isBadRequest());

        // registration
        mvc.perform(post("/api/registrations").contentType(MediaType.APPLICATION_JSON).content("""
                {"person":%s,"paymentMethod":"Invoice","student":false,
                 "options":[{"optionNumber":1,"optionName":"Hotel?","optionValue":"yes"}],
                 "dataProtectionAccepted":true}""".formatted(PERSON))).andExpect(status().isOk());
        mvc.perform(post("/api/registrations").contentType(MediaType.APPLICATION_JSON).content("""
                {"person":%s,"paymentMethod":"Bitcoin","dataProtectionAccepted":true}""".formatted(PERSON)))
                .andExpect(status().isBadRequest());

        // admin
        var admin = httpBasic("admin", "secret");
        mvc.perform(get("/api/admin/participants").with(admin)).andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].options[0].optionValue").value("yes"));
        mvc.perform(get("/api/admin/badges").with(admin)).andExpect(status().isOk());
        mvc.perform(get("/api/admin/papers/" + paperId + "/file").with(admin)).andExpect(status().isOk());

        String rev = mvc.perform(post("/api/admin/reviewers").with(admin).contentType(MediaType.APPLICATION_JSON)
                .content(PERSON.replace("ada@", "rev@"))).andExpect(status().isOk()).andReturn().getResponse()
                .getContentAsString();
        int reviewerId = json.readTree(rev).get("personId").asInt();
        mvc.perform(post("/api/admin/assignments").with(admin).contentType(MediaType.APPLICATION_JSON)
                .content("{\"reviewerId\":%d,\"paperId\":%d}".formatted(reviewerId, paperId)))
                .andExpect(status().isOk());
        mvc.perform(post("/api/admin/reviewers/notify").with(admin).contentType(MediaType.APPLICATION_JSON)
                .content("{\"reviewerIds\":[%d]}".formatted(reviewerId))).andExpect(status().isOk());

        // review
        String token = tokens.reviewerToken(reviewerId);
        mvc.perform(get("/api/review/%d/papers".formatted(reviewerId)).header("X-Review-Token", "bad"))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/review/%d/papers".formatted(reviewerId)).header("X-Review-Token", token))
                .andExpect(jsonPath("$[0].paper.paperId").value(paperId));
        mvc.perform(get("/api/review/%d/papers/%d".formatted(reviewerId, paperId))
                .header("X-Review-Token", token)).andExpect(jsonPath("$.questions.length()", greaterThan(3)))
                .andExpect(jsonPath("$.form.progressStatusId").value(1));
        mvc.perform(put("/api/review/%d/papers/%d".formatted(reviewerId, paperId)).header("X-Review-Token", token)
                .contentType(MediaType.APPLICATION_JSON).content("""
                        {"detailedCommentsToTheAuthor":"good","additionalCommentsToTheOrganisers":"fine",
                         "overallGrade":2,"answers":[{"questionId":2,"answerId":19},{"questionId":1,"text":"yes"}]}"""))
                .andExpect(status().isOk()).andExpect(jsonPath("$.progressStatusId").value(3));
        mvc.perform(put("/api/review/%d/papers/%d".formatted(reviewerId, paperId)).header("X-Review-Token", token)
                .contentType(MediaType.APPLICATION_JSON).content("{\"overallGrade\":1}"))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/admin/ranking").with(admin)).andExpect(jsonPath("$[0].overallGrade").value(2));

        // sql views
        mvc.perform(get("/api/admin/views").with(admin)).andExpect(jsonPath("$", hasItem("corga_AllParticipants")));
        for (String v : new String[] {"corga_AllParticipants", "corga_AllReviewRankings", "corga_AllPaperSubmissionData",
                "corga_AllParticipantsPlusRegistrationOptions", "corga_AllReviewers"}) {
            mvc.perform(get("/api/admin/views/" + v).with(admin)).andExpect(status().isOk());
        }
        mvc.perform(get("/api/admin/views/corga_AllParticipants/csv").with(admin)).andExpect(status().isOk());
        mvc.perform(get("/api/admin/views/users").with(admin)).andExpect(status().isBadRequest());

        // programme publisher
        mvc.perform(post("/api/admin/programme/speeches").with(admin).contentType(MediaType.APPLICATION_JSON)
                .content("{\"title\":\"Keynote\",\"speakers\":\"Grace Hopper\",\"contactEmail\":\"ada@example.org\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].title").value("Keynote"));
        mvc.perform(get("/api/admin/programme/potential-entries").with(admin))
                .andExpect(jsonPath("$[?(@.type=='paper')]").exists())
                .andExpect(jsonPath("$[?(@.type=='invited_speech')]").exists())
                .andExpect(jsonPath("$[?(@.type=='break')]").exists());
        mvc.perform(post("/api/admin/programme/entries").with(admin).contentType(MediaType.APPLICATION_JSON)
                .content("{\"type\":\"paper\",\"refId\":%d,\"from\":\"9:00\",\"to\":\"9:30\"}".formatted(paperId)))
                .andExpect(jsonPath("$.days[0].entries[0].title").value("Notes on the Engine"))
                .andExpect(jsonPath("$.days[0].entries[0].from").value("9:00"));
        String prog = mvc.perform(post("/api/admin/programme/entries").with(admin)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"type\":\"break\",\"refId\":1,\"from\":\"9:30\",\"to\":\"10:00\"}"))
                .andReturn().getResponse().getContentAsString();
        int breakId = json.readTree(prog).get("days").get(0).get("entries").get(1).get("id").asInt();
        mvc.perform(put("/api/admin/programme/entries/" + breakId).with(admin).contentType(MediaType.APPLICATION_JSON)
                .content("{\"to\":\"10:15\"}")).andExpect(jsonPath("$.days[0].entries[1].to").value("10:15"));
        mvc.perform(put("/api/admin/programme/entries/" + breakId).with(admin).contentType(MediaType.APPLICATION_JSON)
                .content("{\"to\":\"banana\"}")).andExpect(status().isBadRequest());
        mvc.perform(put("/api/admin/programme/days/1").with(admin).contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"day 1\",\"heading\":\"Opening day\"}")).andExpect(status().isOk());

        mvc.perform(get("/api/programme")).andExpect(status().isNoContent());
        mvc.perform(get("/api/admin/programme").with(admin))
                .andExpect(jsonPath("$.published").value(false));
        var firstObserver = mvc.perform(get("/api/events")).andExpect(status().isOk())
                .andExpect(request().asyncStarted()).andReturn();
        var secondObserver = mvc.perform(get("/api/events")).andExpect(status().isOk())
                .andExpect(request().asyncStarted()).andReturn();
        mvc.perform(post("/api/admin/programme/publish").with(admin)).andExpect(status().isOk());
        assertEquals(1, firstObserver.getResponse().getContentAsString().lines()
                .filter("data:programme"::equals).count());
        assertEquals(1, secondObserver.getResponse().getContentAsString().lines()
                .filter("data:programme"::equals).count());
        mvc.perform(get("/api/admin/programme").with(admin))
                .andExpect(jsonPath("$.published").value(true));
        mvc.perform(get("/api/programme")).andExpect(status().isOk())
                .andExpect(jsonPath("$.days[0].day.heading").value("Opening day"))
                .andExpect(jsonPath("$.days[0].entries.length()").value(2));
        int entryId = json.readTree(prog).get("days").get(0).get("entries").get(0).get("id").asInt();
        mvc.perform(put("/api/admin/programme/entries/" + entryId).with(admin)
                .contentType(MediaType.APPLICATION_JSON).content("{\"from\":\"9:05\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.published").value(true))
                .andExpect(jsonPath("$.days[0].entries[0].from").value("9:05"));
        mvc.perform(get("/api/programme")).andExpect(status().isOk())
                .andExpect(jsonPath("$.days[0].entries[0].from").value("9:00"));
        assertEquals(1, firstObserver.getResponse().getContentAsString().lines()
                .filter("data:programme"::equals).count());
        mvc.perform(get("/api/programme/entries/" + entryId)).andExpect(jsonPath("$.abstractText").value("An abstract"));
        mvc.perform(delete("/api/admin/programme/entries/" + breakId).with(admin)).andExpect(status().isOk())
                .andExpect(jsonPath("$.published").value(true));
        mvc.perform(delete("/api/admin/programme/publish").with(admin)).andExpect(status().isOk());
        mvc.perform(get("/api/admin/programme").with(admin))
                .andExpect(jsonPath("$.published").value(false));
        mvc.perform(get("/api/programme")).andExpect(status().isNoContent());
        assertEquals(2, firstObserver.getResponse().getContentAsString().lines()
                .filter("data:programme"::equals).count());
        assertEquals(2, secondObserver.getResponse().getContentAsString().lines()
                .filter("data:programme"::equals).count());
        firstObserver.getRequest().getAsyncContext().complete();
        secondObserver.getRequest().getAsyncContext().complete();
        mvc.perform(delete("/api/admin/papers/" + paperId).with(admin)).andExpect(status().isOk());
        mvc.perform(get("/api/admin/papers").with(admin)).andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    @Transactional
    void duplicatePasswordIsRejectedEvenWhenPrecheckMissesIt() throws Exception {
        doReturn(Optional.empty()).when(papers).findByPassword(anyList());
        var data = new MockMultipartFile("data", "", MediaType.APPLICATION_JSON_VALUE, ("""
                {"person":%s,"paper":{"authors":"Ada Lovelace","title":"Concurrent submission",
                 "paperAbstract":"An abstract","password":"race1234"},"dataProtectionAccepted":true}""".formatted(PERSON))
                .getBytes());
        var first = new MockMultipartFile("file", "first.pdf", "application/pdf", "%PDF-1.4".getBytes());
        var second = new MockMultipartFile("file", "second.pdf", "application/pdf", "%PDF-1.4".getBytes());
        mvc.perform(multipart("/api/papers").file(data).file(first)).andExpect(status().isOk());
        mvc.perform(multipart("/api/papers").file(data).file(second)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("This password is already in use, please choose another one."));
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM papers WHERE password = ?",
                Integer.class, tokens.storedPassword("race1234")));
    }

    @Test
    @Transactional
    void legacyPlaintextPasswordCannotBeReused() throws Exception {
        var data = new MockMultipartFile("data", "", MediaType.APPLICATION_JSON_VALUE, ("""
                {"person":%s,"paper":{"authors":"Ada Lovelace","title":"Legacy submission",
                 "paperAbstract":"An abstract","password":"legacy12"},"dataProtectionAccepted":true}""".formatted(PERSON))
                .getBytes());
        var file = new MockMultipartFile("file", "legacy.pdf", "application/pdf", "%PDF-1.4".getBytes());
        String response = mvc.perform(multipart("/api/papers").file(data).file(file)).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        int paperId = json.readTree(response).get("paperId").asInt();
        jdbc.update("UPDATE papers SET password = ? WHERE paperId = ?", "legacy12", paperId);

        mvc.perform(post("/api/papers/access").contentType(MediaType.APPLICATION_JSON)
                .content("{\"password\":\"legacy12\"}")).andExpect(status().isOk())
                .andExpect(jsonPath("$.paper.paperId").value(paperId));
        mvc.perform(multipart("/api/papers").file(data).file(file)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("This password is already in use, please choose another one."));
    }
}
