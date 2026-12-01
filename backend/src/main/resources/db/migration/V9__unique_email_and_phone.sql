CREATE UNIQUE INDEX applicants_email_unique
    ON applicants (lower(email));

CREATE UNIQUE INDEX applicants_phone_unique
    ON applicants (phone_number);