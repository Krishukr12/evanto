import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, ChevronLeft, Phone, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { formatCurrency } from '@venue-manager/utils';
import { Button, Input } from '@/components/design-system';
import {
  createPublicEnquiry,
  requestPublicOtp,
  verifyPublicEnquiry,
} from '@/lib/recommendations';
import { setSession } from '@/lib/api';
import { cn } from '@venue-manager/ui';

interface VenueAvailabilityCheckProps {
  venueSlug: string;
  basePrice: string | number;
  rating: number;
  reviewCount: number;
  capacityMin: number;
  capacityMax: number;
  areaSqFt?: number | null;
  bookingCount: number;
  contactPhone?: string | null;
  contactEmail?: string | null;
  ownerName: string;
  preferredCity?: string;
}

type Step = 'idle' | 'phone' | 'otp' | 'done';

export function VenueAvailabilityCheck({
  venueSlug,
  basePrice,
  rating,
  reviewCount,
  bookingCount,
  preferredCity,
}: VenueAvailabilityCheckProps) {
  const [searchParams] = useSearchParams();
  const [step, setStep] = useState<Step>('idle');
  const [loading, setLoading] = useState(false);
  const [enquiryId, setEnquiryId] = useState<string | null>(null);
  const [enquiryNumber, setEnquiryNumber] = useState<string | null>(null);
  const [phoneVerified, setPhoneVerified] = useState(false);
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');

  useEffect(() => {
    if (searchParams.get('enquire') === '1') setStep('phone');
  }, [searchParams]);

  /** Create lead immediately (unverified) + send OTP. */
  const submitPhone = async () => {
    const digits = phone.replace(/\D/g, '').slice(-10);
    if (digits.length < 10) {
      toast.error('Enter a valid mobile number');
      return;
    }
    setLoading(true);
    try {
      const enquiry = await createPublicEnquiry({
        phone: digits,
        preferredCity,
        venueSlug,
        phoneVerified: false,
      });
      setEnquiryId(String(enquiry.id));
      setEnquiryNumber(String(enquiry.leadNumber || enquiry.id || ''));
      setPhone(digits);
      setPhoneVerified(false);

      try {
        const res = await requestPublicOtp(digits);
        toast.success(res.hint || 'OTP sent');
      } catch {
        toast.success('Enquiry created — enter OTP to verify');
      }
      setStep('otp');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not create enquiry');
    } finally {
      setLoading(false);
    }
  };

  const verifyOtp = async () => {
    if (!enquiryId) {
      toast.error('Enquiry missing — go back and enter phone again');
      return;
    }
    if (otp.trim().length < 4) {
      toast.error('Enter OTP 1234');
      return;
    }
    setLoading(true);
    try {
      const data = await verifyPublicEnquiry(enquiryId, phone, otp.trim());
      if (data.accessToken && data.user) {
        setSession({
          user: data.user,
          accessToken: data.accessToken,
          refreshToken: data.refreshToken,
        });
      }
      setPhoneVerified(true);
      setEnquiryNumber(
        String(data.enquiry?.leadNumber || enquiryNumber || enquiryId),
      );
      setStep('done');
      toast.success('Phone verified');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Invalid OTP');
    } finally {
      setLoading(false);
    }
  };

  const skipVerify = () => {
    setPhoneVerified(false);
    setStep('done');
    toast.success('Enquiry submitted — verify later if needed');
  };

  return (
    <aside className="sticky top-24 rounded-card border border-border bg-card/90 p-5 shadow-card backdrop-blur-sm">
      <div className="flex items-baseline justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-subtle">From</p>
          <p className="mt-0.5 font-display text-2xl text-foreground">{formatCurrency(basePrice)}</p>
        </div>
        <div className="text-right text-xs text-subtle">
          <p>
            ★ {rating.toFixed(1)} · {reviewCount} reviews
          </p>
          <p className="mt-0.5">{bookingCount} bookings</p>
        </div>
      </div>
      <div className="ds-rule my-4" />

      {step === 'idle' ? (
        <Button className="w-full" onClick={() => setStep('phone')}>
          Check Availability
        </Button>
      ) : null}

      {step === 'phone' ? (
        <div className="space-y-3">
          <button
            type="button"
            className="inline-flex items-center gap-1 text-xs text-subtle"
            onClick={() => setStep('idle')}
          >
            <ChevronLeft className="h-3.5 w-3.5" /> Back
          </button>
          <p className="text-sm font-semibold text-foreground">Mobile number</p>
          <p className="text-xs text-subtle">
            Your celebration is one step away! Drop your number and we&apos;ll start planning
            right away.
          </p>
          <div className="relative">
            <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
            <Input
              className="pl-9"
              placeholder="10-digit mobile"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              inputMode="tel"
            />
          </div>
          <Button className="w-full" disabled={loading} onClick={() => void submitPhone()}>
            {loading ? 'Submitting…' : 'Continue'}
          </Button>
        </div>
      ) : null}

      {step === 'otp' ? (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <ShieldCheck className="h-4 w-4 text-primary" />
            Verify with OTP
          </div>
          <p className="text-xs text-subtle">
            Enquiry already sent to the venue. Use OTP <strong>1234</strong> to mark verified, or skip.
          </p>
          {enquiryNumber ? (
            <p className="text-[11px] text-subtle">Reference {enquiryNumber}</p>
          ) : null}
          <Input
            inputMode="numeric"
            maxLength={6}
            placeholder="1234"
            value={otp}
            onChange={(e) => setOtp(e.target.value)}
            className={cn('h-12 text-center text-lg tracking-[0.35em]')}
          />
          <Button className="w-full" disabled={loading} onClick={() => void verifyOtp()}>
            {loading ? 'Verifying…' : 'Verify OTP'}
          </Button>
          <button
            type="button"
            className="w-full text-center text-xs text-subtle hover:underline"
            onClick={skipVerify}
            disabled={loading}
          >
            Skip verification for now
          </button>
        </div>
      ) : null}

      {step === 'done' ? (
        <div className="space-y-3 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
          <p className="font-semibold text-foreground">Enquiry received</p>
          {enquiryNumber ? (
            <p className="text-xs text-subtle">Reference {enquiryNumber}</p>
          ) : null}
          <p
            className={cn(
              'inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold',
              phoneVerified
                ? 'bg-emerald-50 text-emerald-800'
                : 'bg-amber-50 text-amber-900',
            )}
          >
            {phoneVerified ? 'Phone verified' : 'Phone not verified'}
          </p>
          <p className="text-sm text-subtle">
            Lead Executive and the venue team can see this enquiry
            {phoneVerified ? '' : ' (unverified phone)'}.
          </p>
        </div>
      ) : null}
    </aside>
  );
}
