
package com.example.onboarding.applicant;

import com.example.onboarding.IntegrationTest;
import org.junit.jupiter.api.RepeatedTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.test.web.servlet.MvcResult;
import org.mockito.ArgumentCaptor;

import java.security.MessageDigest;
import java.nio.charset.StandardCharsets;
import java.util.HexFormat;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class RegistrationControllerTest extends IntegrationTest {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void register_withValidDetailsAndVerifiedEmail_returnsCreated()
            throws Exception {

        String email = uniqueEmail();
        String phone = uniquePhone();
        String nationalId = uniqueNationalId();

        String token = requestVerificationToken(email);

        mvc.perform(post("/api/applicants/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registrationJson(
                                email, phone, nationalId, token
                        )))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.applicationId").isNotEmpty())
                .andExpect(jsonPath("$.message")
                        .value("Registration successful"));
    }

    @Test
    void register_withDuplicateEmail_returnsBadRequest()
            throws Exception {

        String email = uniqueEmail();

        createApplicant(email, uniquePhone(), uniqueNationalId());

        mvc.perform(post("/api/applicants/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registrationJson(
                                email,
                                uniquePhone(),
                                uniqueNationalId(),
                                "unused-token"
                        )))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message")
                        .value("Email already exists."));
    }

    @Test
    void register_withDuplicatePhone_returnsBadRequest()
            throws Exception {

        String phone = uniquePhone();

        createApplicant(uniqueEmail(), phone, uniqueNationalId());

        mvc.perform(post("/api/applicants/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registrationJson(
                                uniqueEmail(),
                                phone,
                                uniqueNationalId(),
                                "unused-token"
                        )))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message")
                        .value("Phone number already exists."));
    }

    @Test
    void register_withDuplicateNationalId_returnsBadRequest()
            throws Exception {

        String nationalId = uniqueNationalId();

        createApplicant(uniqueEmail(), uniquePhone(), nationalId);

        mvc.perform(post("/api/applicants/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registrationJson(
                                uniqueEmail(),
                                uniquePhone(),
                                nationalId,
                                "unused-token"
                        )))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message")
                        .value("National ID already exists."));
    }

    @Test
    void checkDuplicates_withExistingApplicant_returnsTrue()
            throws Exception {

        String email = uniqueEmail();
        String phone = uniquePhone();
        String nationalId = uniqueNationalId();

        createApplicant(email, phone, nationalId);

        mvc.perform(get("/api/applicants/check-duplicates")
                        .param("email", email)
                        .param("phoneNumber", phone)
                        .param("identificationNumber", nationalId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.emailExists").value(true))
                .andExpect(jsonPath("$.phoneExists").value(true))
                .andExpect(jsonPath("$.identificationNumberExists")
                        .value(true));
    }

    @RepeatedTest(20)
    void register_withConcurrentDuplicateEmail_allowsOnlyOneRegistration()
            throws Exception {

        String email = uniqueEmail();

        String phone1 = uniquePhone();
        String phone2 = uniquePhone();

        String nationalId1 = uniqueNationalId();
        String nationalId2 = uniqueNationalId();

        String token1 = UUID.randomUUID().toString();
        String token2 = UUID.randomUUID().toString();

        insertVerificationToken(email, token1);
        insertVerificationToken(email, token2);

        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);

        ExecutorService executor = Executors.newFixedThreadPool(2);

        try {
            Future<MvcResult> request1 = executor.submit(() -> {
                ready.countDown();
                start.await();

                return mvc.perform(post("/api/applicants/register")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(registrationJson(
                                        email,
                                        phone1,
                                        nationalId1,
                                        token1
                                )))
                        .andReturn();
            });

            Future<MvcResult> request2 = executor.submit(() -> {
                ready.countDown();
                start.await();

                return mvc.perform(post("/api/applicants/register")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(registrationJson(
                                        email,
                                        phone2,
                                        nationalId2,
                                        token2
                                )))
                        .andReturn();
            });

            ready.await();
            start.countDown();

            MvcResult result1 = request1.get();
            MvcResult result2 = request2.get();

            int status1 = result1.getResponse().getStatus();
            int status2 = result2.getResponse().getStatus();

            String body1 = result1.getResponse().getContentAsString();
            String body2 = result2.getResponse().getContentAsString();

            System.out.println("REQUEST 1: "
                    + status1 + " - " + body1);

            System.out.println("REQUEST 2: "
                    + status2 + " - " + body2);

            assertTrue(
                    (status1 == 201 && status2 == 409)
                            || (status1 == 409 && status2 == 201),
                    "Expected one registration to return 201 and the other "
                            + "to return 409, but received "
                            + status1 + " and " + status2
            );

        } finally {
            executor.shutdown();
        }
    }

    private void insertVerificationToken(String email, String token)
            throws Exception {

        String tokenHash = hashToken(token);

        jdbcTemplate.update("""
                INSERT INTO otp_verification_tokens
                    (email, token_hash, expires_at)
                VALUES (?, ?, CURRENT_TIMESTAMP + INTERVAL '10 minutes')
                """,
                email,
                tokenHash
        );
    }

    private String hashToken(String token) throws Exception {

        MessageDigest digest = MessageDigest.getInstance("SHA-256");

        byte[] hash = digest.digest(
                token.getBytes(StandardCharsets.UTF_8)
        );

        return HexFormat.of().formatHex(hash);
    }

    private void createApplicant(
            String email,
            String phone,
            String nationalId) throws Exception {

        String token = requestVerificationToken(email);

        mvc.perform(post("/api/applicants/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registrationJson(
                                email, phone, nationalId, token
                        )))
                .andExpect(status().isCreated());
    }

    private String requestVerificationToken(String email)
            throws Exception {

        mvc.perform(post("/api/otp/send")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                    "email": "%s"
                                }
                                """.formatted(email)))
                .andExpect(status().isOk());

        ArgumentCaptor<SimpleMailMessage> captor =
                ArgumentCaptor.forClass(SimpleMailMessage.class);

        verify(mailSender).send(captor.capture());

        SimpleMailMessage message = captor.getValue();

        assertEquals(email, message.getTo()[0]);

        Matcher matcher = Pattern.compile(
                "(?m)^([0-9]{6})$"
        ).matcher(message.getText());

        assertTrue(matcher.find(), "Email should contain a six-digit OTP");

        String otp = matcher.group(1);

        MvcResult result = mvc.perform(post("/api/otp/verify")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                    "email": "%s",
                                    "otp": "%s"
                                }
                                """.formatted(email, otp)))
                .andExpect(status().isOk())
                .andReturn();

        String responseBody = result.getResponse().getContentAsString();

        Matcher tokenMatcher = Pattern.compile(
                "\"verificationToken\"\\s*:\\s*\"([^\"]+)\""
        ).matcher(responseBody);

        assertTrue(tokenMatcher.find(),
                "Response should contain a verification token");

        return tokenMatcher.group(1);
    }

    private String registrationJson(
            String email,
            String phone,
            String nationalId,
            String token) {

        return """
                {
                    "fullName": "Test Applicant",
                    "dateOfBirth": "2000-01-15",
                    "nationality": "Kenyan",
                    "gender": "Female",
                    "identificationType": "NATIONAL_ID",
                    "identificationNumber": "%s",
                    "email": "%s",
                    "phoneNumber": "%s",
                    "county": "Nairobi",
                    "town": "Westlands",
                    "residentialAddress": "Test Address",
                    "postalAddress": "00100",
                    "password": "Password123!",
                    "verificationToken": "%s"
                }
                """.formatted(nationalId, email, phone, token);
    }

    private String uniqueEmail() {
        return "test-" + UUID.randomUUID() + "@example.com";
    }

    private String uniquePhone() {
        long number = Math.floorMod(
                UUID.randomUUID().getLeastSignificantBits(),
                100_000_000L
        );
        return "+2547" + String.format("%08d", number);
    }

    private String uniqueNationalId() {
        long number = Math.floorMod(
                UUID.randomUUID().getLeastSignificantBits(),
                1_000_000_000L
        );
        return String.format("%09d", number);
    }
}
