
package com.example.onboarding.config;

import com.example.onboarding.applicant.DuplicateApplicantException;
import com.example.onboarding.exceptions.BadRequestException;
import com.example.onboarding.exceptions.InvalidCredentialsException;
import com.example.onboarding.exceptions.NotFoundException;
import com.example.onboarding.exceptions.StatusConflictException;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;

import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.ExceptionHandler;

import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

@ControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log =
            LoggerFactory.getLogger(GlobalExceptionHandler.class);

    // 400 - Validation errors
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ProblemDetail> handleValidation(
            MethodArgumentNotValidException ex) {

        Map<String, String> errors = new HashMap<>();

        ex.getBindingResult().getFieldErrors().forEach(error ->
                errors.put(error.getField(), error.getDefaultMessage())
        );

        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.BAD_REQUEST,
                "Validation failed."
        );

        problem.setTitle("Validation Error");
        problem.setProperty("errors", errors);

        return ResponseEntity.badRequest().body(problem);
    }

    // 409 - Duplicate applicant
    @ExceptionHandler(DuplicateApplicantException.class)
    public ResponseEntity<ProblemDetail> handleDuplicateApplicant(
            DuplicateApplicantException ex) {

        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.CONFLICT,
                ex.getMessage()
        );

        problem.setTitle("Duplicate Applicant");
        problem.setProperty("field", ex.getField());

        return ResponseEntity.status(HttpStatus.CONFLICT).body(problem);
    }

    // 409 - Status conflict
    @ExceptionHandler(StatusConflictException.class)
    public ResponseEntity<ProblemDetail> handleStatusConflict(
            StatusConflictException ex) {

        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.CONFLICT,
                ex.getMessage()
        );

        problem.setTitle("Status Conflict");
        problem.setProperty("currentStatus", ex.getCurrentStatus());

        return ResponseEntity.status(HttpStatus.CONFLICT).body(problem);
    }

    // 401 - Invalid credentials
    @ExceptionHandler(InvalidCredentialsException.class)
    public ResponseEntity<ProblemDetail> handleInvalidCredentials(
            InvalidCredentialsException ex) {

        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.UNAUTHORIZED,
                "Invalid credentials."
        );

        problem.setTitle("Authentication Failed");

        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(problem);
    }

    // 404 - Resource not found
    @ExceptionHandler(NotFoundException.class)
    public ResponseEntity<ProblemDetail> handleNotFound(
            NotFoundException ex) {

        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.NOT_FOUND,
                ex.getMessage()
        );

        problem.setTitle("Resource Not Found");

        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(problem);
    }

    // 400 - Business bad request
    @ExceptionHandler(BadRequestException.class)
    public ResponseEntity<ProblemDetail> handleBadRequest(
            BadRequestException ex) {

        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.BAD_REQUEST,
                ex.getMessage()
        );

        problem.setTitle("Bad Request");

        return ResponseEntity.badRequest().body(problem);
    }

    // 500 - Unexpected errors
    @ExceptionHandler(Exception.class)
    public ResponseEntity<ProblemDetail> handleUnexpectedException(
            Exception ex) {

        String errorId = UUID.randomUUID().toString();

        log.error("Unexpected error. errorId={}", errorId, ex);

        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "An unexpected error occurred. Please try again later."
        );

        problem.setTitle("Internal Server Error");
        problem.setProperty("errorId", errorId);

        return ResponseEntity.internalServerError().body(problem);
    }
}
