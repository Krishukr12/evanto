import { Link, useParams } from 'react-router-dom';
import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  MapPin,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { Container, Button, Input } from '@/components/design-system';
import { SafeImage } from '@/components/ui/safe-image';
import { getBusiness, setSession } from '@/lib/api';
import {
  createPublicEnquiry,
  requestPublicOtp,
  verifyPublicEnquiry,
} from '@/lib/recommendations';
import { cn } from '@venue-manager/ui';

type Step = 'phone' | 'otp' | 'done';

type BusinessImage = {
  id?: string;
  url: string;
  isPrimary?: boolean;
  sortOrder?: number;
};

export function BusinessBookPage() {
  const { slug = '' } = useParams();
  const [business, setBusiness] = useState<{
    id: string;
    businessName: string;
    city?: string;
    state?: string;
    images?: BusinessImage[];
  } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadingBiz, setLoadingBiz] = useState(true);

  const [step, setStep] = useState<Step>('phone');
  const [loading, setLoading] = useState(false);
  const [enquiryId, setEnquiryId] = useState<string | null>(null);
  const [enquiryNumber, setEnquiryNumber] = useState<string | null>(null);
  const [phoneVerified, setPhoneVerified] = useState(false);
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoadingBiz(true);
      setLoadError(null);
      try {
        const data = (await getBusiness(slug)) as {
          id: string;
          businessName: string;
          city?: string;
          state?: string;
          images?: BusinessImage[];
        };
        if (!cancelled) setBusiness(data);
      } catch (err) {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : 'Business not found');
      } finally {
        if (!cancelled) setLoadingBiz(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const heroImage = useMemo(() => {
    const images = [...(business?.images || [])].sort(
      (a, b) => Number(b.isPrimary) - Number(a.isPrimary) || (a.sortOrder ?? 0) - (b.sortOrder ?? 0),
    );
    return images[0]?.url || null;
  }, [business?.images]);

  const stepIndex = step === 'phone' ? 0 : step === 'otp' ? 1 : 2;

  const submitPhone = async () => {
    if (!business) return;
    const digits = phone.replace(/\D/g, '').slice(-10);
    if (digits.length < 10) {
      toast.error('Enter a valid mobile number');
      return;
    }
    setLoading(true);
    try {
      const enquiry = await createPublicEnquiry({
        phone: digits,
        businessId: business.id,
        preferredCity: business.city,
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
        toast.success('Request created — enter OTP to verify');
      }
      setStep('otp');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not submit request');
    } finally {
      setLoading(false);
    }
  };

  const verifyOtp = async () => {
    if (!enquiryId) {
      toast.error('Request missing — go back and enter phone again');
      return;
    }
    if (otp.trim().length < 4) {
      toast.error('Enter OTP');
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
    toast.success('Request submitted — our team may call you');
  };

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="relative flex-1 overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_hsl(var(--primary)/0.12),_transparent_55%),linear-gradient(180deg,_hsl(var(--surface))_0%,_hsl(var(--background))_48%,_hsl(var(--surface))_100%)]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -right-24 top-24 h-72 w-72 rounded-full bg-[hsl(var(--primary)/0.08)] blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -left-16 bottom-10 h-64 w-64 rounded-full bg-[hsl(28_40%_70%/0.18)] blur-3xl"
        />

        <Container className="relative py-8 md:py-14">
          <Link
            to={`/businesses/${slug}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground transition hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </Link>

          <div className="mx-auto mt-8 grid max-w-5xl gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-stretch">
            {/* Visual / venue context */}
            <section className="relative min-h-[280px] overflow-hidden rounded-[1.75rem] border border-border/80 bg-card shadow-soft lg:min-h-[520px]">
              {heroImage ? (
                <SafeImage
                  src={heroImage}
                  alt={business?.businessName || 'Venue'}
                  className="absolute inset-0 h-full w-full object-cover"
                  sizes="(max-width: 1024px) 100vw, 50vw"
                />
              ) : (
                <div className="absolute inset-0 bg-[linear-gradient(145deg,_hsl(var(--primary)/0.25),_hsl(var(--surface))_55%,_hsl(28_30%_88%))]" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-black/10" />
              <div className="absolute inset-x-0 bottom-0 p-6 md:p-8">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/70">
                  Request booking
                </p>
                <h1 className="mt-2 font-display text-3xl leading-tight text-white md:text-4xl">
                  {loadingBiz ? 'Loading…' : business?.businessName || 'Venue'}
                </h1>
                {business?.city ? (
                  <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-white/80">
                    <MapPin className="h-3.5 w-3.5" />
                    {business.city}
                    {business.state ? `, ${business.state}` : ''}
                  </p>
                ) : null}
              </div>
            </section>

            {/* Phone-only form card */}
            <section className="flex flex-col rounded-[1.75rem] border border-border bg-background/95 p-6 shadow-soft backdrop-blur-sm md:p-8">
              {loadingBiz ? (
                <div className="flex flex-1 items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Loading…
                </div>
              ) : loadError || !business ? (
                <div className="flex flex-1 flex-col items-center justify-center py-16 text-center">
                  <p className="text-sm text-destructive">{loadError || 'Business unavailable'}</p>
                  <Link to="/businesses" className="mt-4">
                    <Button variant="outline">Browse businesses</Button>
                  </Link>
                </div>
              ) : (
                <>
                  <div className="mb-8">
                    <ol className="flex items-center gap-2">
                      {(['Phone', 'Verify', 'Done'] as const).map((label, i) => {
                        const active = i === stepIndex;
                        const complete = i < stepIndex;
                        return (
                          <li key={label} className="flex flex-1 items-center gap-2">
                            <div
                              className={cn(
                                'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition',
                                complete || active
                                  ? 'bg-primary text-primary-foreground'
                                  : 'bg-surface text-muted-foreground ring-1 ring-border',
                              )}
                            >
                              {complete ? <CheckCircle2 className="h-4 w-4" /> : i + 1}
                            </div>
                            <span
                              className={cn(
                                'hidden text-xs font-semibold sm:inline',
                                active ? 'text-foreground' : 'text-muted-foreground',
                              )}
                            >
                              {label}
                            </span>
                            {i < 2 ? (
                              <div
                                className={cn(
                                  'mx-1 h-px flex-1',
                                  complete ? 'bg-primary/50' : 'bg-border',
                                )}
                              />
                            ) : null}
                          </li>
                        );
                      })}
                    </ol>
                  </div>

                  {step === 'phone' ? (
                    <div className="flex flex-1 flex-col">
                      <h2 className="font-display text-2xl text-foreground md:text-3xl">
                        What’s your mobile number?
                      </h2>
                      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                        Your celebration starts here! Drop your number and we’ll get the venue
                        talking to you in no time.
                      </p>

                      <div className="mt-8 space-y-4">
                        <label className="block">
                          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                            Mobile number
                          </span>
                          <div className="relative mt-2">
                            <span className="pointer-events-none absolute left-3 top-1/2 flex -translate-y-1/2 items-center gap-2 text-sm text-muted-foreground">
                              <Phone className="h-4 w-4" />
                              +91
                            </span>
                            <Input
                              className="h-12 pl-[4.25rem] text-base tracking-wide"
                              placeholder="98765 43210"
                              value={phone}
                              onChange={(e) => setPhone(e.target.value)}
                              inputMode="tel"
                              autoFocus
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') void submitPhone();
                              }}
                            />
                          </div>
                        </label>

                        <Button
                          size="lg"
                          className="h-12 w-full"
                          disabled={loading}
                          onClick={() => void submitPhone()}
                        >
                          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                          Continue
                        </Button>
                      </div>

                      <p className="mt-auto pt-8 text-center text-[11px] leading-relaxed text-muted-foreground">
                        By continuing, you agree we may contact you about this enquiry.
                      </p>
                    </div>
                  ) : null}

                  {step === 'otp' ? (
                    <div className="flex flex-1 flex-col">
                      <div className="mb-1 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[hsl(var(--primary)/0.12)] text-primary">
                        <ShieldCheck className="h-5 w-5" />
                      </div>
                      <h2 className="mt-4 font-display text-2xl text-foreground md:text-3xl">
                        Enter OTP
                      </h2>
                      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                        Your request is already with the venue. Verify with OTP{' '}
                        <span className="font-semibold text-foreground">1234</span>, or skip for now.
                      </p>
                      {enquiryNumber ? (
                        <p className="mt-3 text-xs text-muted-foreground">
                          Reference{' '}
                          <span className="font-semibold text-foreground">{enquiryNumber}</span>
                        </p>
                      ) : null}

                      <div className="mt-8 space-y-3">
                        <Input
                          inputMode="numeric"
                          maxLength={6}
                          placeholder="• • • •"
                          value={otp}
                          onChange={(e) => setOtp(e.target.value)}
                          className="h-14 text-center text-2xl tracking-[0.45em]"
                          autoFocus
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') void verifyOtp();
                          }}
                        />
                        <Button
                          size="lg"
                          className="h-12 w-full"
                          disabled={loading}
                          onClick={() => void verifyOtp()}
                        >
                          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                          Verify OTP
                        </Button>
                        <button
                          type="button"
                          className="w-full py-2 text-center text-sm text-muted-foreground transition hover:text-foreground"
                          onClick={skipVerify}
                          disabled={loading}
                        >
                          Skip verification for now
                        </button>
                      </div>
                    </div>
                  ) : null}

                  {step === 'done' ? (
                    <div className="flex flex-1 flex-col items-center justify-center py-6 text-center">
                      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-8 ring-emerald-50/60">
                        <CheckCircle2 className="h-8 w-8" />
                      </div>
                      <h2 className="mt-6 font-display text-2xl text-foreground md:text-3xl">
                        Request received
                      </h2>
                      {enquiryNumber ? (
                        <p className="mt-2 text-sm text-muted-foreground">
                          Reference{' '}
                          <span className="font-semibold text-foreground">{enquiryNumber}</span>
                        </p>
                      ) : null}
                      <p
                        className={cn(
                          'mt-4 inline-flex rounded-full px-3 py-1 text-[11px] font-semibold',
                          phoneVerified
                            ? 'bg-emerald-50 text-emerald-800'
                            : 'bg-amber-50 text-amber-900',
                        )}
                      >
                        {phoneVerified ? 'Phone verified' : 'Phone not verified — we’ll call'}
                      </p>
                      <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted-foreground">
                        Our team and the venue have your number
                        {phoneVerified ? '' : ' (unverified)'}. Someone may call for a few more
                        details.
                      </p>
                      <Link to={`/businesses/${slug}`} className="mt-8 w-full">
                        <Button variant="outline" size="lg" className="h-12 w-full">
                          Back to {business.businessName}
                        </Button>
                      </Link>
                    </div>
                  ) : null}
                </>
              )}
            </section>
          </div>
        </Container>
      </main>
      <Footer />
    </div>
  );
}
