import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { ImagePlus, Loader2, Trash2, Upload } from 'lucide-react';
import { AppWorkspaceShell } from '@/components/workspace-shell';
import { navForRole, workspaceTitleForRole } from '@/lib/nav';
import { useAuth } from '@/lib/auth';
import { ApiError, api, MAX_IMAGE_UPLOAD_MB } from '@/lib/api';
import {
  BUSINESS_TYPES,
  INDIAN_STATES,
  VENUE_TYPES,
  fetchSalesBusiness,
  formatBusinessType,
} from '@/lib/business';
import { applyApiFieldErrors, formatApiError } from '@/lib/form-errors';
import {
  ONBOARDING_STEPS,
  FORM_FIELD_KEYS,
  businessToFormValues,
  businessToMatchingProfile,
  defaultOnboardingValues,
  validateMatchingProfile,
  validateStep,
  type OnboardingFormValues,
} from '@/lib/onboarding-schema';
import {
  clearLocalDraft,
  readLocalDraft,
  submitOnboarding,
  upsertServerDraft,
  writeLocalDraft,
  type SaveStatus,
} from '@/lib/onboarding-draft';
import {
  VenueMatchingProfileFields,
  emptyMatchingProfile,
  type MatchingProfileState,
} from '@/components/venue-matching-profile-fields';
import { OnboardingShell } from '@/components/onboarding/OnboardingShell';
import { StepProgress } from '@/components/onboarding/StepProgress';
import { StepFooter } from '@/components/onboarding/StepFooter';
import {
  StepIntro,
  TextField,
  fieldClass,
  labelClass,
} from '@/components/onboarding/fields';

export function CreateBusinessPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { id: routeDraftId } = useParams<{ id?: string }>();

  const [stepIndex, setStepIndex] = useState(0);
  const [maxReachedStep, setMaxReachedStep] = useState(0);
  const [serverId, setServerId] = useState<string | null>(routeDraftId ?? null);
  const [images, setImages] = useState<
    Array<{ url: string; caption?: string; isPrimary?: boolean }>
  >([]);
  const [matchingProfile, setMatchingProfile] =
    useState<MatchingProfileState>(emptyMatchingProfile);
  const [matchingErrors, setMatchingErrors] = useState<
    Partial<Record<'parkingCapacity' | 'roomsCount', string>>
  >({});
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [changeRequestNotes, setChangeRequestNotes] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [bootstrapping, setBootstrapping] = useState(true);
  const [resumePrompt, setResumePrompt] = useState<{
    local: ReturnType<typeof readLocalDraft>;
  } | null>(null);
  const [busyNav, setBusyNav] = useState(false);

  const {
    register,
    getValues,
    setError,
    clearErrors,
    watch,
    reset,
    formState: { errors },
  } = useForm<OnboardingFormValues>({
    defaultValues: defaultOnboardingValues(),
    mode: 'onBlur',
    reValidateMode: 'onChange',
  });

  const businessType = watch('type');
  const hydrated = useRef(false);
  const stateRef = useRef({
    serverId,
    stepIndex,
    matchingProfile,
    images,
    bootstrapping,
    resumePrompt,
  });
  stateRef.current = {
    serverId,
    stepIndex,
    matchingProfile,
    images,
    bootstrapping,
    resumePrompt,
  };

  const persistLocal = useCallback((nextStep?: number, nextServerId?: string | null) => {
    const s = stateRef.current;
    writeLocalDraft({
      serverId: nextServerId !== undefined ? nextServerId : s.serverId,
      stepIndex: nextStep !== undefined ? nextStep : s.stepIndex,
      values: getValues(),
      matchingProfile: s.matchingProfile,
      images: s.images,
      updatedAt: new Date().toISOString(),
    });
  }, [getValues]);

  const syncServer = useCallback(async () => {
    const s = stateRef.current;
    const values = getValues();
    if (!values.businessName?.trim() || values.businessName.trim().length < 2) {
      setSaveStatus('idle');
      return s.serverId;
    }
    setSaveStatus('saving');
    try {
      const saved = await upsertServerDraft({
        serverId: s.serverId,
        values,
        matchingProfile: s.matchingProfile,
        images: s.images,
      });
      setServerId(saved.id);
      writeLocalDraft({
        serverId: saved.id,
        stepIndex: s.stepIndex,
        values: getValues(),
        matchingProfile: s.matchingProfile,
        images: s.images,
        updatedAt: new Date().toISOString(),
      });
      if (
        typeof window !== 'undefined' &&
        !routeDraftId &&
        window.location.pathname.endsWith('/new')
      ) {
        window.history.replaceState(null, '', `/sales/venues/${saved.id}/edit`);
      }
      setSaveStatus('saved');
      return saved.id;
    } catch {
      persistLocal();
      setSaveStatus(typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'error');
      return s.serverId;
    }
  }, [getValues, persistLocal, routeDraftId]);

  /** Save only on blur / explicit commit — not while typing. */
  const saveDraft = useCallback(() => {
    const s = stateRef.current;
    if (!hydrated.current || s.bootstrapping || s.resumePrompt) return;
    persistLocal();
    void syncServer();
  }, [persistLocal, syncServer]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (routeDraftId) {
          const business = await fetchSalesBusiness(routeDraftId);
          if (cancelled) return;
          if (!['DRAFT', 'CHANGES_REQUESTED'].includes(String(business.status))) {
            navigate(`/sales/businesses/${business.id}`, { replace: true });
            return;
          }
          reset(businessToFormValues(business as unknown as Record<string, unknown>));
          setMatchingProfile(
            businessToMatchingProfile(business as unknown as Record<string, unknown>),
          );
          setImages(
            (business.images || []).map((img) => ({
              url: img.url,
              caption: img.caption ?? undefined,
              isPrimary: img.isPrimary,
            })),
          );
          setChangeRequestNotes(
            business.status === 'CHANGES_REQUESTED'
              ? business.changeRequestNotes?.trim() || 'Super Admin requested updates before approval.'
              : null,
          );
          setServerId(business.id);
          const local = readLocalDraft();
          if (local?.serverId === business.id) {
            const localTs = Date.parse(local.updatedAt || '') || 0;
            const serverTs = Date.parse(String(business.updatedAt || '')) || 0;
            // Prefer fresher local draft so cleared fields aren't overwritten by stale server data.
            if (localTs >= serverTs) {
              reset(local.values);
              setMatchingProfile(local.matchingProfile);
              setImages(local.images);
            }
            setStepIndex(local.stepIndex);
            setMaxReachedStep(Math.max(local.stepIndex, 0));
          }
          hydrated.current = true;
          return;
        }

        const local = readLocalDraft();
        if (local && (local.values.businessName || local.serverId)) {
          setResumePrompt({ local });
          return;
        }
        hydrated.current = true;
      } catch (err) {
        setSubmitError(formatApiError(err, 'Failed to load draft'));
        hydrated.current = true;
      } finally {
        if (!cancelled) setBootstrapping(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [routeDraftId, reset, navigate]);

  const applyLocalDraft = (local: NonNullable<ReturnType<typeof readLocalDraft>>) => {
    reset(local.values);
    setMatchingProfile(local.matchingProfile);
    setImages(local.images);
    setServerId(local.serverId);
    setStepIndex(local.stepIndex);
    setMaxReachedStep(Math.max(local.stepIndex, 0));
    if (local.serverId) {
      window.history.replaceState(null, '', `/sales/venues/${local.serverId}/edit`);
    }
    hydrated.current = true;
    setResumePrompt(null);
    setBootstrapping(false);
  };

  const startFresh = () => {
    clearLocalDraft();
    reset(defaultOnboardingValues());
    setMatchingProfile(emptyMatchingProfile());
    setImages([]);
    setServerId(null);
    setChangeRequestNotes(null);
    setStepIndex(0);
    setMaxReachedStep(0);
    hydrated.current = true;
    setResumePrompt(null);
    setBootstrapping(false);
  };

  const applyStepErrors = (fieldErrors: Record<string, string>) => {
    clearErrors();
    const entries = Object.entries(fieldErrors);
    entries.forEach(([key, message], index) => {
      setError(key as keyof OnboardingFormValues, {
        type: 'manual',
        message,
      }, { shouldFocus: index === 0 });
    });
  };

  const goToStep = async (next: number) => {
    setSubmitError(null);
    setBusyNav(true);
    try {
      persistLocal(next);
      await syncServer();
      setStepIndex(next);
      setMaxReachedStep((m) => Math.max(m, next));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setBusyNav(false);
    }
  };

  const onContinue = async () => {
    setSubmitError(null);
    clearErrors();
    const values = getValues();

    if (stepIndex === 4) {
      const profileErrors = validateMatchingProfile(matchingProfile);
      setMatchingErrors(profileErrors);
      if (Object.keys(profileErrors).length) {
        const first = Object.values(profileErrors)[0];
        setSubmitError(first || 'Please fix the highlighted fields before continuing.');
        return;
      }
    }

    if (stepIndex < ONBOARDING_STEPS.length - 1) {
      const result = validateStep(stepIndex, values);
      if (!result.success) {
        applyStepErrors(result.fieldErrors);
        const messages = Object.values(result.fieldErrors);
        setSubmitError(
          messages.length === 1
            ? messages[0]!
            : `Please fix: ${messages.slice(0, 3).join(' · ')}${messages.length > 3 ? '…' : ''}`,
        );
        return;
      }
      await goToStep(stepIndex + 1);
      return;
    }

    // Final submit
    const result = validateStep(6, values);
    if (!result.success) {
      applyStepErrors(result.fieldErrors);
      const firstKey = Object.keys(result.fieldErrors)[0];
      const messages = Object.values(result.fieldErrors);
      setSubmitError(
        messages.length === 1
          ? messages[0]!
          : `Please fix: ${messages.slice(0, 3).join(' · ')}${messages.length > 3 ? '…' : ''}`,
      );
      const jumpTo = ONBOARDING_STEPS.findIndex((s) =>
        (s.fields as readonly string[]).includes(firstKey || ''),
      );
      if (jumpTo >= 0) setStepIndex(jumpTo);
      return;
    }

    setBusyNav(true);
    try {
      const created = await submitOnboarding({
        serverId,
        values,
        matchingProfile,
        images,
      });
      clearLocalDraft();
      navigate(`/sales/businesses/${created.id}`);
    } catch (err) {
      if (err instanceof ApiError && err.details) {
        applyApiFieldErrors(err.details, setError, FORM_FIELD_KEYS);
        const first = Object.values(err.details).flat()[0];
        setSubmitError(first || 'Please fix the highlighted fields before submitting.');
      } else {
        setSubmitError(formatApiError(err, 'Failed to submit venue'));
      }
    } finally {
      setBusyNav(false);
    }
  };

  const onBack = async () => {
    if (stepIndex === 0) {
      navigate('/sales');
      return;
    }
    await goToStep(stepIndex - 1);
  };

  const onUpload = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    setUploadError(null);
    setSubmitError(null);
    try {
      const uploaded: Array<{ url: string; caption?: string; isPrimary?: boolean }> = [];
      for (const file of Array.from(files).slice(0, 6)) {
        const result = await api.uploadFile(file, {
          entityType: 'temp',
          entityId: user?.id || 'anonymous',
          category: 'uploads',
        });
        uploaded.push({
          url: result.secureUrl || result.url,
          isPrimary: images.length === 0 && uploaded.length === 0,
        });
      }
      setImages((prev) => {
        const next = [...prev, ...uploaded];
        if (next.length && !next.some((i) => i.isPrimary)) next[0]!.isPrimary = true;
        stateRef.current.images = next;
        return next;
      });
      saveDraft();
    } catch (err) {
      setUploadError(formatApiError(err, 'Upload failed'));
    } finally {
      setUploading(false);
    }
  };

  const saveLabel = useMemo(() => {
    if (saveStatus === 'saving') return 'Saving…';
    if (saveStatus === 'saved') return 'Saved';
    if (saveStatus === 'offline') return 'Offline — saved on this device';
    if (saveStatus === 'error') return 'Couldn’t sync — saved on this device';
    return null;
  }, [saveStatus]);

  if (!user) return null;
  const chrome = workspaceTitleForRole(String(user.role));

  const wizardBody = (() => {
    if (bootstrapping || resumePrompt) {
      return (
        <OnboardingShell
          title="Create Business"
          subtitle="Submit for Super Admin verification. Owner account is created on approval."
          stepLabel="Resume"
          stepIndex={0}
          stepCount={ONBOARDING_STEPS.length}
          progress={<span />}
          footer={<div />}
        >
          {resumePrompt ? (
            <div className="space-y-5">
              <StepIntro title="Unfinished draft">
                You have an unfinished draft
                {resumePrompt.local?.values.businessName
                  ? ` for “${resumePrompt.local.values.businessName}”`
                  : ''}
                . Continue where you left off, or start fresh.
              </StepIntro>
              <div className="flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  className="ws-btn-primary h-11 flex-1"
                  onClick={() => applyLocalDraft(resumePrompt.local!)}
                >
                  Continue draft
                </button>
                <button
                  type="button"
                  className="inline-flex h-11 flex-1 items-center justify-center rounded-xl border border-[hsl(var(--ws-surface-muted))] bg-white text-sm font-semibold text-[hsl(var(--ws-ink))]"
                  onClick={startFresh}
                >
                  Start fresh
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-1 items-center justify-center py-16 text-sm text-[hsl(var(--ws-ink-muted))]">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading…
            </div>
          )}
        </OnboardingShell>
      );
    }

    const step = ONBOARDING_STEPS[stepIndex]!;
    const isLast = stepIndex === ONBOARDING_STEPS.length - 1;
    const isChangeFollowUp = Boolean(changeRequestNotes);

    return (
      <OnboardingShell
        title={isChangeFollowUp ? 'Update & re-submit' : 'Create Business'}
        subtitle={
          isChangeFollowUp
            ? 'Address the Super Admin notes below, then re-submit for verification.'
            : 'Submit for Super Admin verification. Owner account is created on approval.'
        }
        stepLabel={step.label}
        stepIndex={stepIndex}
        stepCount={ONBOARDING_STEPS.length}
        progress={
          <StepProgress
            stepIndex={stepIndex}
            maxReachedStep={maxReachedStep}
            onJump={(i) => void goToStep(i)}
            errorSteps={(() => {
              const errorKeys = new Set(Object.keys(errors));
              if (!errorKeys.size) return undefined;
              const set = new Set<number>();
              ONBOARDING_STEPS.forEach((s, i) => {
                if ((s.fields as readonly string[]).some((f) => errorKeys.has(f))) {
                  set.add(i);
                }
              });
              return set.size ? set : undefined;
            })()}
          />
        }
        saveStatus={saveLabel}
        footer={
          <StepFooter
            hideBack={false}
            onBack={() => void onBack()}
            onContinue={() => void onContinue()}
            continueLabel={
              isLast
                ? isChangeFollowUp
                  ? 'Re-submit for verification'
                  : 'Submit for verification'
                : 'Continue'
            }
            busy={busyNav || uploading}
          />
        }
      >
        <div className="space-y-5">
          {changeRequestNotes ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-amber-800">
                Changes requested
              </p>
              <p className="mt-1.5 leading-relaxed">{changeRequestNotes}</p>
            </div>
          ) : null}
          <StepIntro title={step.label}>{step.hint}</StepIntro>

          {stepIndex === 0 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                name="type"
                label="Type"
                register={register}
                errors={errors}
                onBlurSave={saveDraft}
                as="select"
              >
                {BUSINESS_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t.replace(/_/g, ' ')}
                  </option>
                ))}
              </TextField>
              <TextField
                name="businessName"
                label="Business name"
                register={register}
                errors={errors}
                onBlurSave={saveDraft}
                placeholder="Grand Palm Banquets"
              />
              {businessType === 'VENUE' ? (
                <TextField
                  name="venueType"
                  label="Venue type"
                  register={register}
                  errors={errors}
                  onBlurSave={saveDraft}
                  as="select"
                >
                  {VENUE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t.replace(/_/g, ' ')}
                    </option>
                  ))}
                </TextField>
              ) : null}
              <TextField
                name="shortDescription"
                label="Short description"
                register={register}
                errors={errors}
                onBlurSave={saveDraft}
                placeholder="Premium banquet in Koramangala"
                optional
                className="sm:col-span-2"
              />
              <TextField
                name="description"
                label="Description"
                register={register}
                errors={errors}
                onBlurSave={saveDraft}
                as="textarea"
                placeholder="Amenities, seating style, parking…"
                optional
                className="sm:col-span-2"
              />
            </div>
          ) : null}

          {stepIndex === 1 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                name="ownerName"
                label="Owner name"
                register={register}
                errors={errors}
                onBlurSave={saveDraft}
              />
              <TextField
                name="ownerPhone"
                label="Owner phone"
                register={register}
                errors={errors}
                onBlurSave={saveDraft}
                placeholder="9876543210"
                inputMode="numeric"
                maxLength={10}
              />
              <TextField
                name="ownerEmail"
                label="Owner email"
                register={register}
                errors={errors}
                onBlurSave={saveDraft}
                type="email"
                className="sm:col-span-2"
              />
              <TextField
                name="primaryContactName"
                label="Primary contact name"
                register={register}
                errors={errors}
                onBlurSave={saveDraft}
                optional
              />
              <TextField
                name="primaryContactPhone"
                label="Primary contact phone"
                register={register}
                errors={errors}
                onBlurSave={saveDraft}
                placeholder="9876543210"
                inputMode="numeric"
                maxLength={10}
                optional
              />
            </div>
          ) : null}

          {stepIndex === 2 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                name="address"
                label="Street / address"
                register={register}
                errors={errors}
                onBlurSave={saveDraft}
                placeholder="12 MG Road, Koramangala"
                className="sm:col-span-2"
              />
              <TextField
                name="city"
                label="City"
                register={register}
                errors={errors}
                onBlurSave={saveDraft}
              />
              <TextField
                name="state"
                label="State"
                register={register}
                errors={errors}
                onBlurSave={saveDraft}
                as="select"
              >
                {INDIAN_STATES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </TextField>
              <TextField
                name="pincode"
                label="Pincode"
                register={register}
                errors={errors}
                onBlurSave={saveDraft}
                placeholder="560034"
                inputMode="numeric"
                maxLength={6}
              />
            </div>
          ) : null}

          {stepIndex === 3 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                name="basePrice"
                label="Base price (₹)"
                register={register}
                errors={errors}
                onBlurSave={saveDraft}
                type="number"
                optional
              />
              <TextField
                name="capacityMin"
                label="Capacity min"
                register={register}
                errors={errors}
                onBlurSave={saveDraft}
                type="number"
                optional
              />
              <TextField
                name="capacityMax"
                label="Capacity max"
                register={register}
                errors={errors}
                onBlurSave={saveDraft}
                type="number"
                optional
              />
              <TextField
                name="gstNumber"
                label="GST number"
                register={register}
                errors={errors}
                onBlurSave={saveDraft}
                placeholder="29AAAAA0000A1Z5"
                maxLength={15}
                optional
              />
              <TextField
                name="panNumber"
                label="PAN"
                register={register}
                errors={errors}
                onBlurSave={saveDraft}
                placeholder="AAAAA0000A"
                maxLength={10}
                optional
              />
            </div>
          ) : null}

          {stepIndex === 4 ? (
            <VenueMatchingProfileFields
              value={matchingProfile}
              onChange={(next) => {
                setMatchingProfile(next);
                stateRef.current.matchingProfile = next;
                setMatchingErrors({});
              }}
              onBlurSave={saveDraft}
              onCommit={saveDraft}
              inputClass={fieldClass}
              labelClass={labelClass}
              errors={matchingErrors}
            />
          ) : null}

          {stepIndex === 5 ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-[hsl(var(--ws-ink))]">Venue photos</p>
                  <p className="mt-0.5 text-xs text-[hsl(var(--ws-ink-muted))]">
                    JPEG, PNG, WebP, or AVIF · max {MAX_IMAGE_UPLOAD_MB} MB each
                  </p>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[hsl(var(--ws-surface-muted))] bg-white px-3 py-2 text-xs font-semibold text-[hsl(var(--ws-ink))] transition hover:border-[hsl(var(--ws-mist))] hover:bg-[hsl(var(--ws-canvas))]">
                  {uploading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Upload className="h-3.5 w-3.5" />
                  )}
                  Upload
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    disabled={uploading}
                    onChange={(e) => {
                      void onUpload(e.target.files);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
              {uploadError ? (
                <div
                  role="alert"
                  className="rounded-xl border border-[hsl(var(--ws-danger)/0.25)] bg-[rgb(254_242_242)] px-4 py-3 text-sm text-[hsl(var(--ws-danger))]"
                >
                  {uploadError}
                </div>
              ) : null}
              {images.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[hsl(var(--ws-mist))] bg-[hsl(var(--ws-canvas))] px-4 py-12 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[rgb(232_243_244)] text-[hsl(var(--ws-primary))]">
                    <ImagePlus className="h-6 w-6" />
                  </div>
                  <p className="mt-3 text-sm font-medium text-[hsl(var(--ws-ink))]">No photos yet</p>
                  <p className="mt-1 max-w-xs text-xs text-[hsl(var(--ws-ink-muted))]">
                    Optional — add a few venue shots to help verification.
                  </p>
                </div>
              ) : (
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {images.map((img, idx) => (
                    <li
                      key={`${img.url}-${idx}`}
                      className="overflow-hidden rounded-xl border border-[hsl(var(--ws-surface-muted))] bg-white"
                    >
                      <img src={img.url} alt="" className="aspect-video w-full object-cover" />
                      <div className="flex items-center justify-between gap-2 px-2 py-1.5">
                        <button
                          type="button"
                          className="ws-link text-[10px] uppercase tracking-wide"
                          onClick={() => {
                            setImages((prev) => {
                              const next = prev.map((row, i) => ({
                                ...row,
                                isPrimary: i === idx,
                              }));
                              stateRef.current.images = next;
                              return next;
                            });
                            saveDraft();
                          }}
                        >
                          {img.isPrimary ? 'Primary' : 'Set primary'}
                        </button>
                        <button
                          type="button"
                          className="rounded-md p-1 text-[hsl(var(--ws-ink-muted))] hover:bg-[hsl(var(--ws-surface-muted)/0.5)] hover:text-[hsl(var(--ws-danger))]"
                          onClick={() => {
                            setImages((prev) => {
                              const next = prev.filter((_, i) => i !== idx);
                              stateRef.current.images = next;
                              return next;
                            });
                            saveDraft();
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}

          {stepIndex === 6 ? (
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <ReviewRow label="Business" value={getValues('businessName')} />
                <ReviewRow label="Type" value={formatBusinessType(getValues('type'))} />
                {getValues('type') === 'VENUE' ? (
                  <ReviewRow
                    label="Venue type"
                    value={(getValues('venueType') || '').replace(/_/g, ' ')}
                  />
                ) : null}
                <ReviewRow label="Owner" value={getValues('ownerName')} />
                <ReviewRow label="Phone" value={getValues('ownerPhone')} />
                <ReviewRow label="Email" value={getValues('ownerEmail')} />
                <ReviewRow
                  label="Address"
                  value={`${getValues('address')}, ${getValues('city')}, ${getValues('state')} ${getValues('pincode')}`}
                  className="sm:col-span-2"
                />
                <ReviewRow
                  label="Photos"
                  value={images.length ? `${images.length} uploaded` : 'None'}
                />
              </div>
              <button type="button" className="ws-link text-sm" onClick={() => setStepIndex(0)}>
                Edit from start
              </button>
            </div>
          ) : null}

          {submitError ? (
            <div
              role="alert"
              className="rounded-xl border border-[hsl(var(--ws-danger)/0.25)] bg-[rgb(254_242_242)] px-4 py-3 text-sm text-[hsl(var(--ws-danger))]"
            >
              {submitError}
            </div>
          ) : null}

          {Object.keys(errors).length && stepIndex === 6 ? (
            <div className="rounded-xl border border-[hsl(var(--ws-warning)/0.35)] bg-[rgb(255_251_235)] px-4 py-3 text-sm text-[rgb(180_83_9)]">
              Some required fields are still incomplete. Use the step dots to jump back and fix them.
            </div>
          ) : null}
        </div>
      </OnboardingShell>
    );
  })();

  return (
    <AppWorkspaceShell
      title={chrome.title}
      tagline={chrome.tagline}
      navGroups={navForRole(String(user.role))}
      userName={`${user.firstName} ${user.lastName}`}
      userEmail={user.email}
      userInitials={`${user.firstName[0]}${user.lastName[0]}`}
      onLogout={logout}
    >
      {wizardBody}
    </AppWorkspaceShell>
  );
}

function ReviewRow({
  label,
  value,
  className,
}: {
  label: string;
  value: string;
  className?: string;
}) {
  return (
    <div
      className={`rounded-xl border border-[hsl(var(--ws-surface-muted))] bg-[hsl(var(--ws-canvas))] px-3.5 py-3 ${className || ''}`}
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[hsl(var(--ws-ink-muted))]">
        {label}
      </p>
      <p className="mt-1 text-sm font-medium text-[hsl(var(--ws-ink))]">{value || '—'}</p>
    </div>
  );
}
