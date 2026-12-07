
import { Component, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../api.service';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './register.component.html',
  styleUrl: './register.component.css',
})
export class RegisterComponent implements OnDestroy {

  step = 1;
  loading = false;
  errorMessage = '';
  successMessage = '';

  fieldErrors: { [key: string]: string } = {};
  submitted = false;

  // OTP properties
  otpStage = false;
  otpCode = '';
  otpDigits: string[] = ['', '', '', '', '', ''];
  verificationToken = '';
  resendCooldown = 0;
  private cooldownTimer: ReturnType<typeof setInterval> | null = null;

  // Name properties
  firstName = '';
  middleName = '';
  lastName = '';

  dateOfBirth = '';
  nationality = 'Kenyan';
  gender = '';
  identificationNumber = '';

  email = '';
  countryCode = '+254';
  phone = '';
  county = '';
  town = '';

  password = '';
  confirmPassword = '';

  occupation = '';
  employer = '';
  monthlyIncome = '';

  showPassword = false;
  showConfirmPassword = false;

  // Duplicate checking
  emailExists = false;
  phoneExists = false;
  identificationNumberExists = false;

  // Uploaded documents
  idDocument: File | null = null;
  kraDocument: File | null = null;
  passportPhoto: File | null = null;
  incomeDocument: File | null = null;
  employmentLetter: File | null = null;

  private readonly MAX_FILE_SIZE = 5 * 1024 * 1024;

  private readonly allowedDocumentExtensions = [
    'pdf', 'png', 'jpg', 'jpeg'
  ];

  private readonly allowedImageExtensions = [
    'png', 'jpg', 'jpeg'
  ];

  private readonly allowedDocumentMimeTypes = [
    'application/pdf', 'image/png', 'image/jpeg'
  ];

  private readonly allowedImageMimeTypes = [
    'image/png', 'image/jpeg'
  ];

  countryCodes = [
    { label: 'Kenya', code: '+254', digits: 9 },
    { label: 'Uganda', code: '+256', digits: 9 },
    { label: 'Tanzania', code: '+255', digits: 9 },
    { label: 'Rwanda', code: '+250', digits: 9 }
  ];

  // County and town dropdown data
  counties: { name: string; towns: string[] }[] = [
    {
      name: 'Nairobi',
      towns: ['Westlands', 'Kilimani', 'Karen', 'Kahawa', 'CBD', 'Embakasi']
    },
    {
      name: 'Kiambu',
      towns: ['Thika', 'Ruiru', 'Kiambu', 'Kikuyu', 'Limuru', 'Juja']
    },
    {
      name: 'Machakos',
      towns: ['Machakos', 'Athi River', 'Mlolongo', 'Kangundo', 'Tala']
    },
    {
      name: 'Kajiado',
      towns: ['Kitengela', 'Ngong', 'Kajiado', 'Ongata Rongai', 'Isinya']
    },
    {
      name: 'Nakuru',
      towns: ['Nakuru', 'Naivasha', 'Gilgil', 'Molo', 'Njoro']
    },
    {
      name: 'Mombasa',
      towns: ['Mombasa', 'Likoni', 'Bamburi', 'Kisauni', 'Nyali']
    },
    {
      name: 'Kisumu',
      towns: ['Kisumu', 'Ahero', 'Maseno', 'Muhoroni']
    },
    {
      name: 'Uasin Gishu',
      towns: ['Eldoret', 'Burnt Forest', 'Turbo', 'Moiben']
    },
    {
      name: 'Meru',
      towns: ['Meru', 'Maua', 'Nkubu', 'Timau']
    },
    {
      name: 'Nyeri',
      towns: ['Nyeri', 'Karatina', 'Othaya', 'Mukurweini']
    }
  ];

  constructor(
    private router: Router,
    private api: ApiService
  ) {}

  // =====================================================
  // GETTERS
  // =====================================================

  get fullName(): string {
    return [this.firstName, this.middleName, this.lastName]
      .filter(name => name.trim().length > 0)
      .join(' ');
  }

  get selectedCountry() {
    return this.countryCodes.find(c => c.code === this.countryCode);
  }

  get selectedCounty() {
    return this.counties.find(c => c.name === this.county);
  }

  get availableTowns(): string[] {
    return this.selectedCounty?.towns || [];
  }

  get emailValid(): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(this.email.trim());
  }

  get nationalIdValid(): boolean {
    return /^\d{9}$/.test(this.identificationNumber);
  }

  get phoneValid(): boolean {
    return this.selectedCountry
      ? /^\d+$/.test(this.phone) &&
      this.phone.length === this.selectedCountry.digits
      : false;
  }

  get passwordValid(): boolean {
    return this.password.length >= 8 &&
      /[A-Za-z]/.test(this.password) &&
      /\d/.test(this.password);
  }

  get passwordsMatch(): boolean {
    return this.password === this.confirmPassword &&
      this.confirmPassword.length > 0;
  }

  get fullInternationalPhone(): string {
    return `${this.countryCode}${this.phone}`;
  }

  get documentsValid(): boolean {
    return !!this.idDocument &&
      !!this.kraDocument &&
      !!this.passportPhoto;
  }

  get otpComplete(): boolean {
    return this.otpDigits.every(digit => /^\d$/.test(digit));
  }

  // =====================================================
  // OTP HELPERS
  // =====================================================

  updateOtpCode(): void {
    this.otpCode = this.otpDigits.join('');
  }

  private resetOtpInputs(): void {
    this.otpDigits = ['', '', '', '', '', ''];
    this.otpCode = '';
  }

  trackByIndex(index: number): number {
    return index;
  }

  onOtpFocus(event: FocusEvent): void {
    const input = event.target as HTMLInputElement;
    input.select();
  }

  private focusOtpInput(index: number): void {
    const input = document.getElementById(
      `otp-${index}`
    ) as HTMLInputElement | null;

    input?.focus();
    input?.select();
  }

  // Supports normal typing, pasting and email OTP autofill.
  onOtpInput(index: number, value: string, event: Event): void {
    const input = event.target as HTMLInputElement;
    const digits = value.replace(/\D/g, '').slice(0, 6);

    if (!digits) {
      this.otpDigits[index] = '';
      input.value = '';
      this.updateOtpCode();
      this.errorMessage = '';
      return;
    }

    const availableDigits = 6 - index;
    const enteredDigits = digits.slice(0, availableDigits);

    for (let i = 0; i < enteredDigits.length; i++) {
      this.otpDigits[index + i] = enteredDigits[i];
    }

    input.value = enteredDigits[0] || '';

    this.updateOtpCode();
    this.errorMessage = '';

    const nextIndex = Math.min(index + enteredDigits.length, 5);

    if (enteredDigits.length > 0 && nextIndex > index) {
      this.focusOtpInput(nextIndex);
    }
  }

  onOtpKeydown(index: number, event: KeyboardEvent): void {
    if (event.key === 'Backspace') {
      event.preventDefault();

      if (this.otpDigits[index]) {
        this.otpDigits[index] = '';
      } else if (index > 0) {
        this.otpDigits[index - 1] = '';
        this.focusOtpInput(index - 1);
      }

      this.updateOtpCode();
      this.errorMessage = '';
      return;
    }

    if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault();
      this.focusOtpInput(index - 1);
      return;
    }

    if (event.key === 'ArrowRight' && index < 5) {
      event.preventDefault();
      this.focusOtpInput(index + 1);
      return;
    }

    const allowedKeys = [
      'Tab',
      'Delete',
      'ArrowLeft',
      'ArrowRight',
      'Home',
      'End'
    ];

    if (
      !allowedKeys.includes(event.key) &&
      !/^\d$/.test(event.key) &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey
    ) {
      event.preventDefault();
    }
  }

  onOtpPaste(index: number, event: ClipboardEvent): void {
    event.preventDefault();

    const pasted = (event.clipboardData?.getData('text') || '')
      .replace(/\D/g, '')
      .slice(0, 6 - index);

    if (!pasted) return;

    for (let i = index; i < 6; i++) {
      this.otpDigits[i] = '';
    }

    [...pasted].forEach((digit, offset) => {
      this.otpDigits[index + offset] = digit;
    });

    this.updateOtpCode();
    this.errorMessage = '';

    const focusIndex = Math.min(index + pasted.length, 5);
    this.focusOtpInput(focusIndex);
  }

  // =====================================================
  // COUNTY AND TOWN
  // =====================================================

  onCountyChange(): void {
    this.town = '';
    delete this.fieldErrors['county'];
    delete this.fieldErrors['town'];
  }

  // =====================================================
  // FIELD CHANGES
  // =====================================================

  onIdentificationNumberChange(value: string): void {
    this.identificationNumber = value.replace(/\D/g, '').slice(0, 9);
    this.identificationNumberExists = false;
    delete this.fieldErrors['identificationNumber'];
  }

  onEmailChange(): void {
    this.emailExists = false;
    delete this.fieldErrors['email'];
  }

  onPhoneChange(): void {
    this.phoneExists = false;
    delete this.fieldErrors['phone'];
  }

  // =====================================================
  // DUPLICATE CONFLICT HANDLING
  // =====================================================

  private handleDuplicateConflict(error: HttpErrorResponse): boolean {
    if (error.status !== 409) {
      return false;
    }

    const message = String(
      error.error?.detail ||
      error.error?.message ||
      error.error?.error ||
      ''
    ).toLowerCase();

    const field = String(error.error?.field || '').toLowerCase();

    this.fieldErrors = {};
    this.errorMessage = '';
    this.otpStage = false;
    this.verificationToken = '';

    if (
      field === 'email' ||
      (!field && message.includes('email'))
    ) {
      this.emailExists = true;
      this.fieldErrors['email'] =
        'This email address is already registered.';
      this.step = 2;

    } else if (
      field === 'phone' ||
      (!field && (
        message.includes('phone') ||
        message.includes('mobile')
      ))
    ) {
      this.phoneExists = true;
      this.fieldErrors['phone'] =
        'This phone number is already registered.';
      this.step = 2;

    } else if (
      field === 'identificationNumber' ||
      field === 'identification_number' ||
      field === 'national_id' ||
      (!field && (
        message.includes('identification') ||
        message.includes('national id') ||
        message.includes('national_id')
      ))
    ) {
      this.identificationNumberExists = true;
      this.fieldErrors['identificationNumber'] =
        'This National ID is already registered.';
      this.step = 1;

    } else {
      this.errorMessage =
        'An account with the provided details already exists. Please check your information.';
      this.step = 1;
    }

    return true;
  }

  // =====================================================
  // DOCUMENT VALIDATION
  // =====================================================

  validateDocument(file: File, type: string): string | null {
    if (file.size > this.MAX_FILE_SIZE) {
      return 'File too large. Maximum allowed size is 5MB per document.';
    }

    if (file.size === 0) {
      return 'The selected file is empty. Please choose another file.';
    }

    const extension = file.name.split('.').pop()?.toLowerCase();
    const isPassportPhoto = type === 'photo';

    const allowedExtensions = isPassportPhoto
      ? this.allowedImageExtensions
      : this.allowedDocumentExtensions;

    const allowedMimeTypes = isPassportPhoto
      ? this.allowedImageMimeTypes
      : this.allowedDocumentMimeTypes;

    if (!extension || !allowedExtensions.includes(extension)) {
      return isPassportPhoto
        ? 'Passport photo must be PNG, JPG or JPEG.'
        : 'Unsupported file format. Please upload PDF, PNG, JPG or JPEG.';
    }

    if (file.type && !allowedMimeTypes.includes(file.type.toLowerCase())) {
      return isPassportPhoto
        ? 'Invalid passport photo format. Use PNG, JPG or JPEG.'
        : 'Invalid document format. Use PDF, PNG, JPG or JPEG.';
    }

    return null;
  }

  // =====================================================
  // CLEAR FIELD ERRORS
  // =====================================================

  private clearFieldErrors(): void {
    this.fieldErrors = {};
  }

  // =====================================================
  // STEP 1 VALIDATION
  // =====================================================

  private validateStepOne(): boolean {
    this.fieldErrors = {};

    if (!this.firstName.trim()) {
      this.fieldErrors['firstName'] = 'First name is required.';
    }

    if (!this.lastName.trim()) {
      this.fieldErrors['lastName'] = 'Last name is required.';
    }

    if (!this.dateOfBirth) {
      this.fieldErrors['dateOfBirth'] = 'Date of birth is required.';
    } else if (new Date(this.dateOfBirth) >= new Date()) {
      this.fieldErrors['dateOfBirth'] = 'Date of birth must be in the past.';
    }

    if (!this.gender) {
      this.fieldErrors['gender'] = 'Please select your gender.';
    }

    if (!this.nationalIdValid) {
      this.fieldErrors['identificationNumber'] =
        'National ID must contain exactly 9 digits.';
    }

    return Object.keys(this.fieldErrors).length === 0;
  }

  // =====================================================
  // STEP 2 VALIDATION
  // =====================================================

  private validateStepTwo(): boolean {
    this.fieldErrors = {};

    if (!this.email.trim()) {
      this.fieldErrors['email'] = 'Email address is required.';
    } else if (!this.emailValid) {
      this.fieldErrors['email'] = 'Enter a valid email address.';
    }

    if (!this.phone) {
      this.fieldErrors['phone'] = 'Phone number is required.';
    } else if (!this.phoneValid) {
      this.fieldErrors['phone'] =
        `Enter a valid ${this.selectedCountry?.digits || 9}-digit phone number.`;
    }

    if (!this.county) {
      this.fieldErrors['county'] = 'Please select your county.';
    }

    if (!this.town) {
      this.fieldErrors['town'] = 'Please select your town.';
    }

    return Object.keys(this.fieldErrors).length === 0;
  }

  // =====================================================
  // STEP 3 VALIDATION
  // =====================================================

  private validateStepThree(): boolean {
    this.fieldErrors = {};

    if (!this.password) {
      this.fieldErrors['password'] = 'Password is required.';
    } else if (!this.passwordValid) {
      this.fieldErrors['password'] =
        'Use at least 8 characters, including a letter and a number.';
    }

    if (!this.confirmPassword) {
      this.fieldErrors['confirmPassword'] =
        'Please confirm your password.';
    } else if (!this.passwordsMatch) {
      this.fieldErrors['confirmPassword'] = 'Passwords do not match.';
    }

    return Object.keys(this.fieldErrors).length === 0;
  }

  // =====================================================
  // DUPLICATE CHECKING
  // =====================================================

  private applyDuplicateErrors(res: any): boolean {
    this.emailExists = !!res.emailExists;
    this.phoneExists = !!res.phoneExists;
    this.identificationNumberExists =
      !!res.identificationNumberExists;

    this.fieldErrors = {};

    if (this.emailExists) {
      this.fieldErrors['email'] =
        'This email address is already registered.';
    }

    if (this.phoneExists) {
      this.fieldErrors['phone'] =
        'This phone number is already registered.';
    }

    if (this.identificationNumberExists) {
      this.fieldErrors['identificationNumber'] =
        'This National ID is already registered.';
    }

    if (this.identificationNumberExists) {
      this.step = 1;
    } else if (this.emailExists || this.phoneExists) {
      this.step = 2;
    }

    return this.emailExists ||
      this.phoneExists ||
      this.identificationNumberExists;
  }

  // =====================================================
  // STEP NAVIGATION
  // =====================================================

  nextStep(): void {
    if (this.loading) return;

    this.errorMessage = '';

    if (this.step === 1) {
      if (!this.validateStepOne()) return;
      this.checkIdentificationNumberBeforeNextStep();
      return;
    }

    if (this.step === 2) {
      if (!this.validateStepTwo()) return;
      this.checkDuplicatesBeforeNextStep();
      return;
    }

    if (this.step === 3) {
      if (!this.validateStepThree()) return;
      this.step = 4;
      return;
    }

    if (this.step === 4) {
      if (!this.documentsValid) {
        this.errorMessage =
          'Upload your National ID, KRA PIN Certificate and Passport Photo.';
        return;
      }

      this.step = 5;
    }
  }

  private checkIdentificationNumberBeforeNextStep(): void {
    if (this.loading) return;

    this.loading = true;
    this.errorMessage = '';
    this.fieldErrors = {};

    this.api.checkDuplicates(
      '',
      '',
      this.identificationNumber
    ).subscribe({
      next: (res) => {
        this.loading = false;

        if (this.applyDuplicateErrors(res)) return;

        this.step = 2;
      },
      error: (error: HttpErrorResponse) => {
        this.loading = false;

        if (this.handleDuplicateConflict(error)) return;

        this.errorMessage =
          'Unable to verify your National ID. Please try again.';
      }
    });
  }

  private checkDuplicatesBeforeNextStep(): void {
    if (this.loading) return;

    this.loading = true;
    this.errorMessage = '';

    this.api.checkDuplicates(
      this.email.trim().toLowerCase(),
      this.fullInternationalPhone,
      this.identificationNumber
    ).subscribe({
      next: (res) => {
        this.loading = false;

        if (this.applyDuplicateErrors(res)) return;

        this.step = 3;
      },
      error: (error: HttpErrorResponse) => {
        this.loading = false;

        if (this.handleDuplicateConflict(error)) return;

        this.errorMessage =
          'Something went wrong. Please try again.';
      }
    });
  }

  previousStep(): void {
    if (this.step > 1 && !this.loading) {
      this.step--;
      this.errorMessage = '';
      this.clearFieldErrors();
    }
  }

  editStep(targetStep: number): void {
    if (targetStep >= 1 && targetStep <= 4 && !this.loading) {
      this.step = targetStep;
      this.errorMessage = '';
      this.successMessage = '';
      this.clearFieldErrors();
    }
  }

  // =====================================================
  // DOCUMENT SELECTION
  // =====================================================

  onFileSelected(event: Event, type: string): void {
    const input = event.target as HTMLInputElement;

    if (!input.files || input.files.length === 0) return;

    const file = input.files[0];

    const allowedTypes = [
      'id', 'kra', 'photo', 'income', 'employment'
    ];

    if (!allowedTypes.includes(type)) {
      this.errorMessage = 'Invalid document upload field.';
      input.value = '';
      return;
    }

    const validationError = this.validateDocument(file, type);

    if (validationError) {
      this.errorMessage = validationError;
      input.value = '';
      return;
    }

    this.errorMessage = '';

    if (type === 'id') this.idDocument = file;
    else if (type === 'kra') this.kraDocument = file;
    else if (type === 'photo') this.passportPhoto = file;
    else if (type === 'income') this.incomeDocument = file;
    else if (type === 'employment') this.employmentLetter = file;
  }

  removeDocument(type: string): void {
    const inputIds: { [key: string]: string } = {
      id: 'idUpload',
      kra: 'kraUpload',
      photo: 'photoUpload',
      income: 'incomeUpload',
      employment: 'employmentUpload'
    };

    if (type === 'id') this.idDocument = null;
    else if (type === 'kra') this.kraDocument = null;
    else if (type === 'photo') this.passportPhoto = null;
    else if (type === 'income') this.incomeDocument = null;
    else if (type === 'employment') this.employmentLetter = null;

    const input = document.getElementById(
      inputIds[type]
    ) as HTMLInputElement | null;

    if (input) input.value = '';

    this.errorMessage = '';
  }

  getFileName(file: File | null): string {
    return file ? file.name : '';
  }

  // =====================================================
  // SUBMIT REGISTRATION
  // =====================================================

  submitRegistration(): void {
    if (this.loading) return;

    if (!this.documentsValid) {
      this.errorMessage =
        'Upload your National ID, KRA PIN Certificate and Passport Photo.';
      this.step = 4;
      return;
    }

    if (!this.validateStepOne()) {
      this.step = 1;
      return;
    }

    if (!this.validateStepTwo()) {
      this.step = 2;
      return;
    }

    if (!this.validateStepThree()) {
      this.step = 3;
      return;
    }

    this.loading = true;
    this.errorMessage = '';

    this.api.checkDuplicates(
      this.email.trim().toLowerCase(),
      this.fullInternationalPhone,
      this.identificationNumber
    ).subscribe({
      next: (res) => {
        if (this.applyDuplicateErrors(res)) {
          this.loading = false;
          return;
        }

        this.requestOtp();
      },
      error: (error: HttpErrorResponse) => {
        this.loading = false;

        if (this.handleDuplicateConflict(error)) return;

        this.errorMessage =
          'Something went wrong. Please try again.';
      }
    });
  }

  // =====================================================
  // REQUEST OTP
  // =====================================================

  private requestOtp(): void {
    this.api.sendOtp(this.email.trim().toLowerCase()).subscribe({
      next: () => {
        this.loading = false;
        this.otpStage = true;
        this.resetOtpInputs();
        this.verificationToken = '';
        this.startResendCooldown();
      },
      error: () => {
        this.loading = false;
        this.errorMessage =
          'Unable to send verification code. Please try again.';
      }
    });
  }

  // =====================================================
  // OTP RESEND COOLDOWN
  // =====================================================

  private startResendCooldown(): void {
    if (this.cooldownTimer) {
      clearInterval(this.cooldownTimer);
      this.cooldownTimer = null;
    }

    this.resendCooldown = 60;

    this.cooldownTimer = setInterval(() => {
      this.resendCooldown--;

      if (this.resendCooldown <= 0) {
        this.resendCooldown = 0;

        if (this.cooldownTimer) {
          clearInterval(this.cooldownTimer);
          this.cooldownTimer = null;
        }
      }
    }, 1000);
  }

  resendOtp(): void {
    if (this.loading || this.resendCooldown > 0) return;

    this.loading = true;
    this.errorMessage = '';

    this.api.sendOtp(this.email.trim().toLowerCase()).subscribe({
      next: () => {
        this.loading = false;
        this.resetOtpInputs();
        this.verificationToken = '';
        this.startResendCooldown();
      },
      error: () => {
        this.loading = false;
        this.errorMessage =
          'Unable to resend verification code. Please try again.';
      }
    });
  }

  // =====================================================
  // VERIFY OTP
  // =====================================================

  verifyEmailOtp(): void {
    if (this.loading) return;

    this.updateOtpCode();

    if (!this.otpComplete) {
      this.errorMessage =
        'Enter the complete 6-digit verification code.';
      return;
    }

    this.loading = true;
    this.errorMessage = '';

    this.api.verifyOtp(
      this.email.trim().toLowerCase(),
      this.otpCode
    ).subscribe({
      next: (res: any) => {
        this.verificationToken = res?.verificationToken || '';

        if (!this.verificationToken) {
          this.loading = false;
          this.errorMessage =
            'Verification token was not received. Please try again.';
          return;
        }

        this.completeRegistration();
      },
      error: () => {
        this.loading = false;
        this.errorMessage =
          'Invalid or expired verification code.';
      }
    });
  }

  // =====================================================
  // COMPLETE REGISTRATION AND UPLOAD DOCUMENTS
  // =====================================================

  private completeRegistration(): void {
    const payload = {
      fullName: this.fullName.trim(),
      dateOfBirth: this.dateOfBirth,
      nationality: this.nationality,
      gender: this.gender,
      identificationType: 'NATIONAL_ID',
      identificationNumber: this.identificationNumber.trim(),
      email: this.email.trim().toLowerCase(),
      phoneNumber: this.fullInternationalPhone,
      county: this.county.trim(),
      town: this.town.trim(),
      password: this.password,
      verificationToken: this.verificationToken
    };

    this.api.registerApplicant(payload).subscribe({
      next: (res: any) => {
        const applicantId =
          res?.applicationId ?? res?.applicantId ?? res?.id;

        if (!applicantId) {
          this.loading = false;
          this.errorMessage =
            'Your application was created, but its reference could not be retrieved. Please contact support.';
          return;
        }

        const fd = new FormData();

        if (this.idDocument) {
          fd.append('nationalId', this.idDocument);
        }

        if (this.kraDocument) {
          fd.append('kraCertificate', this.kraDocument);
        }

        if (this.passportPhoto) {
          fd.append('passportPhoto', this.passportPhoto);
        }

        if (this.incomeDocument) {
          fd.append('proofOfIncome', this.incomeDocument);
        }

        if (this.employmentLetter) {
          fd.append('employmentLetter', this.employmentLetter);
        }

        this.api.uploadDocuments(applicantId, fd).subscribe({
          next: () => {
            this.loading = false;
            this.otpStage = false;
            this.successMessage =
              'Application submitted successfully! Your application has been received. You can now log in to track its progress.';
            this.errorMessage = '';
            this.stopResendCooldown();
          },
          error: () => {
            this.loading = false;
            this.errorMessage =
              'Your application was created, but document upload failed. Please contact support before submitting again.';
          }
        });
      },
      error: (error: HttpErrorResponse) => {
        this.loading = false;

        if (this.handleDuplicateConflict(error)) return;

        this.errorMessage =
          'Registration failed. Please try again.';
      }
    });
  }

  // =====================================================
  // TIMER CLEANUP
  // =====================================================

  private stopResendCooldown(): void {
    if (this.cooldownTimer) {
      clearInterval(this.cooldownTimer);
      this.cooldownTimer = null;
    }

    this.resendCooldown = 0;
  }

  ngOnDestroy(): void {
    this.stopResendCooldown();
  }

  // =====================================================
  // NAVIGATION
  // =====================================================

  goHome(): void {
    this.router.navigate(['/']);
  }

  goToLogin(): void {
    this.router.navigate(['/login']);
  }
}
