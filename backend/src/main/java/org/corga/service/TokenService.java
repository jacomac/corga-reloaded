package org.corga.service;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.util.Base64;
import java.util.List;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import org.corga.config.CorgaProperties;
import org.springframework.stereotype.Service;

/** HMAC based helpers: reviewer links (replaces the legacy MD5 "chk" parameter) and stored paper passwords. */
@Service
public class TokenService {

    private final byte[] secret;

    public TokenService(CorgaProperties props) {
        this.secret = props.security().tokenSecret().getBytes(StandardCharsets.UTF_8);
    }

    private String hmac(String purpose, String value) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret, "HmacSHA256"));
            byte[] out = mac.doFinal((purpose + ":" + value).getBytes(StandardCharsets.UTF_8));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(out);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }

    public String reviewerToken(int reviewerId) {
        return hmac("reviewer", String.valueOf(reviewerId));
    }

    public boolean verifyReviewerToken(int reviewerId, String token) {
        return token != null && MessageDigest.isEqual(reviewerToken(reviewerId).getBytes(StandardCharsets.UTF_8),
                token.getBytes(StandardCharsets.UTF_8));
    }

    /** 43 characters, fits the unchanged papers.password column (varchar 50). */
    public String storedPassword(String plain) {
        return hmac("paper", plain);
    }

    /** Stored representations that identify a paper: the hash and the plain text used by legacy data. */
    public List<String> passwordCandidates(String plain) {
        return List.of(storedPassword(plain), plain);
    }
}
