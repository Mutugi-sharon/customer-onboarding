
package com.example.onboarding.auth;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
@CrossOrigin(origins = "http://localhost:4200")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody LoginRequest req) {
        return ResponseEntity.ok(
                authService.loginApplicant(req)
        );
    }

    @PostMapping("/staff-login")
    public ResponseEntity<?> staffLogin(
            @RequestBody StaffLoginRequest req) {

        return ResponseEntity.ok(
                authService.loginStaff(req)
        );
    }
}
