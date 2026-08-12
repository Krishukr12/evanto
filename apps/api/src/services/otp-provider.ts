/**
 * Pluggable OTP provider — swap StaticOtpProvider for a real SMS/WhatsApp provider later.
 */
export interface OtpProvider {
  /** Request an OTP for a phone number. Returns metadata for the client. */
  requestOtp(phone: string): Promise<{ message: string; expiresIn: number; hint?: string }>;
  /** Verify an OTP. Throws or returns false on failure. */
  verifyOtp(phone: string, code: string): Promise<boolean>;
}

/** Development / staging OTP — always accepts code "1234". */
export class StaticOtpProvider implements OtpProvider {
  constructor(private readonly staticCode = '1234') {}

  async requestOtp(phone: string) {
    const normalized = phone.replace(/\D/g, '').slice(-10);
    if (normalized.length < 10) {
      throw new Error('Enter a valid 10-digit phone number');
    }
    return {
      message: 'OTP sent successfully',
      expiresIn: 300,
      hint: `Use OTP ${this.staticCode} for now`,
    };
  }

  async verifyOtp(phone: string, code: string) {
    const normalized = phone.replace(/\D/g, '').slice(-10);
    if (normalized.length < 10) return false;
    return String(code).trim() === this.staticCode;
  }
}

export const otpProvider: OtpProvider = new StaticOtpProvider('1234');
