
package com.example.onboarding.applicant;

public class DuplicateApplicantException extends RuntimeException {

    private final String field;

    public DuplicateApplicantException(String field) {
        super(field + " already exists.");
        this.field = field;
    }

    public String getField() {
        return field;
    }
}
