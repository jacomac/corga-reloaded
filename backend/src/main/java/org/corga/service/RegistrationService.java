package org.corga.service;

import java.util.Map;

import org.corga.config.CorgaProperties;
import org.corga.model.Models;
import org.corga.model.Models.Person;
import org.corga.model.Models.RegistrationRequest;
import org.corga.repo.PeopleRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class RegistrationService {

    public static final String PAYMENT_INVOICE = "Invoice";

    private final PeopleRepository people;
    private final PdfService pdf;
    private final MailService mail;
    private final CorgaProperties props;

    public RegistrationService(PeopleRepository people, PdfService pdf, MailService mail, CorgaProperties props) {
        this.people = people;
        this.pdf = pdf;
        this.mail = mail;
        this.props = props;
    }

    @Transactional
    public Person register(RegistrationRequest req) {
        var c = props.conference();
        if (!c.paymentMethods().contains(req.paymentMethod())) {
            throw new IllegalArgumentException("Unknown payment method " + req.paymentMethod());
        }
        int id = people.insert(req.person(), req.paymentMethod());
        people.addRole(id, Models.ROLE_PARTICIPANT, null);
        people.replaceOptions(id, req.options());
        Person p = people.find(id).orElseThrow();

        boolean invoice = PAYMENT_INVOICE.equals(req.paymentMethod());
        String text = MailService.fill("""
                Dear ##first## ##last##,

                This is to confirm that you have registered yourself to the ##conference##.

                Should there be a registration fee and should you have chosen to pay by invoice,
                you will find the invoice attached to this message.

                Looking forward to seeing you there,
                Best regards,
                The Conference Organizers <##admin##>
                """, Map.of("first", p.firstName(), "last", p.lastName(), "conference", c.name(),
                "admin", props.mail().administrator()));
        if (invoice) {
            mail.send(p.email(), "Registration: " + c.name(), text, "invoice-" + id + ".pdf",
                    pdf.invoice(p, id, req.student()));
        } else {
            mail.send(p.email(), "Registration: " + c.name(), text);
        }
        mail.send(props.mail().organizer(), "New registration: " + p.firstName() + " " + p.lastName(),
                p.firstName() + " " + p.lastName() + ", " + p.organization() + " (" + p.country() + ")\n"
                        + "Payment method: " + req.paymentMethod());
        return p;
    }
}
