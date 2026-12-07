
package com.example.onboarding.exceptions;

public class StatusConflictException extends RuntimeException {

    private final String currentStatus;

    public StatusConflictException(String message, String currentStatus) {
        super(message);
        this.currentStatus = currentStatus;
    }

    public String getCurrentStatus() {
        return currentStatus;
    }
}
