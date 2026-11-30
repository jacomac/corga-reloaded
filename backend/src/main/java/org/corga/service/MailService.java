package org.corga.service;

import java.util.Map;

import org.corga.config.CorgaProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import jakarta.mail.internet.MimeMessage;

@Service
public class MailService {

    private static final Logger log = LoggerFactory.getLogger(MailService.class);

    private final ObjectProvider<JavaMailSender> sender;
    private final CorgaProperties props;
    private final String smtpHost;

    public MailService(ObjectProvider<JavaMailSender> sender, CorgaProperties props,
            @Value("${spring.mail.host:}") String smtpHost) {
        this.sender = sender;
        this.props = props;
        this.smtpHost = smtpHost;
    }

    public void send(String to, String subject, String text) {
        send(to, subject, text, null, null);
    }

    /** Sends a plain text mail (optionally with one attachment). Without a configured SMTP host the mail is logged. */
    public void send(String to, String subject, String text, String attachmentName, byte[] attachment) {
        JavaMailSender s = sender.getIfAvailable();
        if (s == null || smtpHost == null || smtpHost.isBlank()) {
            log.info("[mail not sent - no SMTP host configured] to={} subject={}\n{}", to, subject, text);
            return;
        }
        try {
            MimeMessage msg = s.createMimeMessage();
            MimeMessageHelper h = new MimeMessageHelper(msg, attachment != null, "UTF-8");
            h.setFrom(props.mail().administrator());
            h.setTo(to);
            h.setSubject(subject);
            h.setText(text, false);
            if (attachment != null) {
                h.addAttachment(attachmentName, new ByteArrayResource(attachment));
            }
            s.send(msg);
        } catch (Exception e) {
            throw new MailFailedException("Could not send mail to " + to + ": " + e.getMessage(), e);
        }
    }

    /** Replaces ##key## placeholders, the syntax used by the legacy templates. */
    public static String fill(String template, Map<String, String> values) {
        String out = template;
        for (var e : values.entrySet()) {
            out = out.replace("##" + e.getKey() + "##", e.getValue() == null ? "" : e.getValue());
        }
        return out;
    }

    public static class MailFailedException extends RuntimeException {
        public MailFailedException(String m, Throwable cause) {
            super(m, cause);
        }
    }
}
