import { Link, useNavigate } from 'react-router-dom';
import { useEffect, useState, type DragEvent } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import {
  ArrowLeft,
  GripVertical,
  ImagePlus,
  Loader2,
  Trash2,
  Upload,
} from 'lucide-react';
import { AppWorkspaceShell } from '@/components/workspace-shell';
import { venueManagerNavGroups } from '@/lib/nav';
import { useAuth } from '@/lib/auth';
import { useEntitlements } from '@/lib/entitlement-context';
import { api, MAX_IMAGE_UPLOAD_MB } from '@/lib/api';
import { formatSaasApiError } from '@/lib/saas-errors';
import {
  BUSINESS_TYPES,
  INDIAN_STATES,
  VENUE_TYPES,
  createOwnerBusiness,
} from '@/lib/owner';
import {
  VenueMatchingProfileFields,
  emptyMatchingProfile,
  matchingProfileToPayload,
  type MatchingProfileState,
} from '@/components/venue-matching-profile-fields';

const optionalPositiveInt = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? undefined : Number(v)),
  z.number().int().positive().optional(),
);
const optionalPositive = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? undefined : Number(v)),
  z.number().positive().optional(),
);
const optionalPhone = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? undefined : v),
  z.string().regex(/^[6-9]\d{9}$/, 'Invalid phone').optional(),
);

const formSchema = z.object({
  type: z.enum(BUSINESS_TYPES),
  businessName: z.string().min(2, 'Business name is required'),
  ownerName: z.string().min(2, 'Owner name is required'),
  ownerEmail: z.string().email('Valid email required'),
  ownerPhone: z.string().regex(/^[6-9]\d{9}$/, '10-digit Indian mobile'),
  address: z.string().min(5, 'Address is required'),
  city: z.string().min(2, 'City is required'),
  state: z.string().min(2, 'State is required'),
  pincode: z.string().regex(/^\d{6}$/, '6-digit pincode'),
  description: z.string().optional(),
  shortDescription: z.string().optional(),
  capacityMin: optionalPositiveInt,
  capacityMax: optionalPositiveInt,
  basePrice: optionalPositive,
  venueType: z.enum(VENUE_TYPES).optional(),
  gstNumber: z.string().optional(),
  panNumber: z.string().optional(),
  primaryContactName: z.string().optional(),
  primaryContactPhone: optionalPhone,
});

type FormValues = z.infer<typeof formSchema>;

const inputClass =
  'mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100';
const labelClass = 'text-xs font-semibold uppercase tracking-[0.12em] text-slate-500';

export function AddVenuePage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const {
    getUsage,
    canConsume,
    isUsableSubscription,
    planName,
    loading: entitlementsLoading,
    refresh: refreshEntitlements,
  } = useEntitlements();
  const venueUsage = getUsage('venues.max');
  const atLimit = !entitlementsLoading && (!isUsableSubscription || !canConsume('venues.max'));

  const [images, setImages] = useState<
    Array<{ url: string; caption?: string; isPrimary?: boolean }>
  >([]);
  const [matchingProfile, setMatchingProfile] = useState<MatchingProfileState>(emptyMatchingProfile);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const [fileDropActive, setFileDropActive] = useState(false);

  const { register, handleSubmit, watch, reset } = useForm<FormValues>({
    defaultValues: {
      type: 'VENUE',
      state: 'Karnataka',
      venueType: 'BANQUET_HALL',
      ownerName: '',
      ownerEmail: '',
      ownerPhone: '',
    },
  });

  useEffect(() => {
    if (!user) return;
    const phone = String(user.phone || '').replace(/\D/g, '').slice(-10);
    const validPhone = /^[6-9]\d{9}$/.test(phone) ? phone : '';
    reset({
      type: 'VENUE',
      state: 'Karnataka',
      venueType: 'BANQUET_HALL',
      ownerName: `${user.firstName} ${user.lastName}`.trim(),
      ownerEmail: user.email,
      ownerPhone: validPhone,
      primaryContactName: `${user.firstName} ${user.lastName}`.trim(),
      primaryContactPhone: validPhone || undefined,
    });
  }, [user, reset]);

  const businessType = watch('type');

  const quotaLabel = (() => {
    if (!venueUsage) return null;
    if (venueUsage.unlimited) return 'Unlimited venues on your plan';
    if (venueUsage.limit == null) return null;
    return `${venueUsage.used ?? 0} of ${venueUsage.limit} venues used${
      planName ? ` · ${planName}` : ''
    }`;
  })();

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
        return next;
      });
    } catch (err) {
      setUploadError(formatSaasApiError(err, 'Upload failed'));
    } finally {
      setUploading(false);
    }
  };

  const onSubmit = handleSubmit(async (raw) => {
    setSubmitError(null);
    setFieldErrors({});
    if (atLimit) {
      setSubmitError(
        !isUsableSubscription
          ? 'Choose an active plan before adding another venue.'
          : 'Your plan venue limit is reached. Upgrade to add another venue.',
      );
      return;
    }

    const parsed = formSchema.safeParse(raw);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] || 'form');
        if (!next[key]) next[key] = issue.message;
      }
      setFieldErrors(next);
      setSubmitError('Please fix the highlighted fields.');
      return;
    }

    const values = parsed.data;
    try {
      const payload: Record<string, unknown> = {
        type: values.type,
        businessName: values.businessName.trim(),
        ownerName: values.ownerName.trim(),
        ownerEmail: values.ownerEmail.trim().toLowerCase(),
        ownerPhone: values.ownerPhone.trim(),
        address: values.address.trim(),
        city: values.city.trim(),
        state: values.state.trim(),
        pincode: values.pincode.trim(),
      };
      if (values.description?.trim()) payload.description = values.description.trim();
      if (values.shortDescription?.trim()) {
        payload.shortDescription = values.shortDescription.trim();
      }
      if (values.gstNumber?.trim()) payload.gstNumber = values.gstNumber.trim();
      if (values.panNumber?.trim()) payload.panNumber = values.panNumber.trim();
      if (values.primaryContactName?.trim()) {
        payload.primaryContactName = values.primaryContactName.trim();
      }
      if (values.primaryContactPhone) {
        payload.primaryContactPhone = values.primaryContactPhone;
      }
      if (values.capacityMin != null) payload.capacityMin = values.capacityMin;
      if (values.capacityMax != null) payload.capacityMax = values.capacityMax;
      if (values.basePrice != null) payload.basePrice = values.basePrice;
      if (values.type === 'VENUE' && values.venueType) payload.venueType = values.venueType;
      if (images.length) payload.images = images;
      Object.assign(payload, matchingProfileToPayload(matchingProfile));

      const created = await createOwnerBusiness(payload);
      await refreshEntitlements();
      navigate(`/businesses/${created.id}`, {
        state: { justSubmitted: true },
      });
    } catch (err) {
      setSubmitError(formatSaasApiError(err, 'Failed to submit venue'));
    }
  });

  if (!user) return null;

  return (
    <AppWorkspaceShell
      title="Evanto"
      tagline="Venue CRM workspace"
      navGroups={venueManagerNavGroups}
      userName={`${user.firstName} ${user.lastName}`}
      userEmail={user.email}
      userInitials={`${user.firstName[0]}${user.lastName[0]}`}
      onLogout={logout}
    >
      <form onSubmit={onSubmit} className="mx-auto max-w-3xl space-y-6">
        <div>
          <Link
            to="/businesses"
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            My venues
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Add venue</h1>
          <p className="mt-1 text-sm text-slate-500">
            Submit a new property for Super Admin verification. It stays pending until approved.
          </p>
          {quotaLabel ? (
            <p className="mt-2 text-xs font-medium text-slate-600">{quotaLabel}</p>
          ) : null}
        </div>

        {atLimit ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            {!isUsableSubscription ? (
              <>
                You need an active subscription before adding venues.{' '}
                <Link to="/subscription/plans" className="font-semibold underline">
                  Choose a plan
                </Link>
              </>
            ) : (
              <>
                You’ve reached your plan’s venue limit.{' '}
                <Link to="/subscription/plans" className="font-semibold underline">
                  Upgrade plan
                </Link>{' '}
                to add another venue.
              </>
            )}
          </div>
        ) : null}

        <section className="ws-card space-y-4 p-5">
          <h2 className="text-sm font-semibold text-slate-900">Business details</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Type</label>
              <select className={inputClass} {...register('type')} disabled={atLimit}>
                {BUSINESS_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Business name</label>
              <input
                className={inputClass}
                {...register('businessName')}
                placeholder="Grand Palm Banquets"
                disabled={atLimit}
              />
              {fieldErrors.businessName ? (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.businessName}</p>
              ) : null}
            </div>
            {businessType === 'VENUE' ? (
              <div>
                <label className={labelClass}>Venue type</label>
                <select className={inputClass} {...register('venueType')} disabled={atLimit}>
                  {VENUE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t.replace(/_/g, ' ')}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
            <div className="sm:col-span-2">
              <label className={labelClass}>Short description</label>
              <input
                className={inputClass}
                {...register('shortDescription')}
                placeholder="Premium banquet in Koramangala"
                disabled={atLimit}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>Description</label>
              <textarea
                rows={3}
                className={inputClass}
                {...register('description')}
                placeholder="Amenities, seating style, parking…"
                disabled={atLimit}
              />
            </div>
          </div>
        </section>

        <section className="ws-card space-y-4 p-5">
          <h2 className="text-sm font-semibold text-slate-900">Owner & contact</h2>
          <p className="text-xs text-slate-500">
            Prefills from your account. Edit only if this venue has a different on-site contact.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Owner name</label>
              <input className={inputClass} {...register('ownerName')} disabled={atLimit} />
              {fieldErrors.ownerName ? (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.ownerName}</p>
              ) : null}
            </div>
            <div>
              <label className={labelClass}>Owner phone</label>
              <input
                className={inputClass}
                {...register('ownerPhone')}
                placeholder="9876543210"
                disabled={atLimit}
              />
              {fieldErrors.ownerPhone ? (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.ownerPhone}</p>
              ) : null}
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>Owner email</label>
              <input
                className={inputClass}
                type="email"
                {...register('ownerEmail')}
                disabled={atLimit}
              />
              {fieldErrors.ownerEmail ? (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.ownerEmail}</p>
              ) : null}
            </div>
            <div>
              <label className={labelClass}>Primary contact name</label>
              <input className={inputClass} {...register('primaryContactName')} disabled={atLimit} />
            </div>
            <div>
              <label className={labelClass}>Primary contact phone</label>
              <input
                className={inputClass}
                {...register('primaryContactPhone')}
                disabled={atLimit}
              />
              {fieldErrors.primaryContactPhone ? (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.primaryContactPhone}</p>
              ) : null}
            </div>
          </div>
        </section>

        <section className="ws-card space-y-4 p-5">
          <h2 className="text-sm font-semibold text-slate-900">Location & pricing</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className={labelClass}>Address</label>
              <input className={inputClass} {...register('address')} disabled={atLimit} />
              {fieldErrors.address ? (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.address}</p>
              ) : null}
            </div>
            <div>
              <label className={labelClass}>City</label>
              <input className={inputClass} {...register('city')} disabled={atLimit} />
              {fieldErrors.city ? (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.city}</p>
              ) : null}
            </div>
            <div>
              <label className={labelClass}>State</label>
              <select className={inputClass} {...register('state')} disabled={atLimit}>
                {INDIAN_STATES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Pincode</label>
              <input
                className={inputClass}
                {...register('pincode')}
                placeholder="560034"
                disabled={atLimit}
              />
              {fieldErrors.pincode ? (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.pincode}</p>
              ) : null}
            </div>
            <div>
              <label className={labelClass}>Base price (₹)</label>
              <input
                className={inputClass}
                type="number"
                {...register('basePrice')}
                disabled={atLimit}
              />
            </div>
            <div>
              <label className={labelClass}>Capacity min</label>
              <input
                className={inputClass}
                type="number"
                {...register('capacityMin')}
                disabled={atLimit}
              />
            </div>
            <div>
              <label className={labelClass}>Capacity max</label>
              <input
                className={inputClass}
                type="number"
                {...register('capacityMax')}
                disabled={atLimit}
              />
            </div>
            <div>
              <label className={labelClass}>GST number</label>
              <input className={inputClass} {...register('gstNumber')} disabled={atLimit} />
            </div>
            <div>
              <label className={labelClass}>PAN</label>
              <input className={inputClass} {...register('panNumber')} disabled={atLimit} />
            </div>
          </div>
        </section>

        <section className="ws-card space-y-4 p-5">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Venue matching profile</h2>
            <p className="mt-1 text-xs text-slate-500">
              Helps Booking Concierge and customers match your venue accurately.
            </p>
          </div>
          <VenueMatchingProfileFields
            value={matchingProfile}
            onChange={setMatchingProfile}
            inputClass={inputClass}
            labelClass={labelClass}
          />
        </section>

        <section
          className={`ws-card space-y-4 p-5 transition ${
            fileDropActive ? 'border-[hsl(var(--ws-primary))] ring-2 ring-[rgb(5_91_101_/0.2)]' : ''
          }`}
          onDragOver={(e) => {
            e.preventDefault();
            if (Array.from(e.dataTransfer.types).includes('Files')) setFileDropActive(true);
          }}
          onDragLeave={(e) => {
            if (e.currentTarget.contains(e.relatedTarget as Node)) return;
            setFileDropActive(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setFileDropActive(false);
            if (e.dataTransfer.files?.length) void onUpload(e.dataTransfer.files);
          }}
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Photos</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                JPEG, PNG, WebP, or AVIF · max {MAX_IMAGE_UPLOAD_MB} MB each
              </p>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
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
                disabled={uploading || atLimit}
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
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {uploadError}
            </div>
          ) : null}
          {images.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-10 text-center">
              <ImagePlus className="h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm text-slate-500">
                Optional — upload or drag venue photos here before submit.
              </p>
            </div>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-3">
              {images.map((img, idx) => (
                <li
                  key={`${img.url}-${idx}`}
                  draggable={!uploading}
                  onDragStart={(e) => {
                    setDragIndex(idx);
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', String(idx));
                  }}
                  onDragEnd={() => {
                    setDragIndex(null);
                    setDropIndex(null);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    e.dataTransfer.dropEffect = 'move';
                    if (dragIndex !== null && dropIndex !== idx) setDropIndex(idx);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const from =
                      dragIndex ?? Number.parseInt(e.dataTransfer.getData('text/plain'), 10);
                    setDragIndex(null);
                    setDropIndex(null);
                    if (!Number.isFinite(from) || from === idx) return;
                    setImages((prev) => {
                      const next = [...prev];
                      const [moved] = next.splice(from, 1);
                      if (!moved) return prev;
                      next.splice(idx, 0, moved);
                      return next;
                    });
                  }}
                  className={`relative overflow-hidden rounded-xl border bg-white transition ${
                    dropIndex === idx
                      ? 'border-[hsl(var(--ws-primary))] ring-2 ring-[rgb(5_91_101_/0.2)]'
                      : 'border-slate-200'
                  } ${dragIndex === idx ? 'opacity-50' : ''} cursor-grab active:cursor-grabbing`}
                >
                  <img
                    src={img.url}
                    alt=""
                    className="pointer-events-none aspect-video w-full object-cover"
                    draggable={false}
                  />
                  <span className="absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-md bg-black/55 text-white">
                    <GripVertical className="h-4 w-4" />
                  </span>
                  <div className="flex items-center justify-between gap-2 px-2 py-1.5">
                    <button
                      type="button"
                      className="text-[10px] font-semibold uppercase tracking-wide text-emerald-700"
                      onClick={() =>
                        setImages((prev) =>
                          prev.map((row, i) => ({ ...row, isPrimary: i === idx })),
                        )
                      }
                    >
                      {img.isPrimary ? 'Primary' : 'Set primary'}
                    </button>
                    <button
                      type="button"
                      className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-red-600"
                      onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {submitError ? (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {submitError}
          </div>
        ) : null}

        <div className="flex justify-end gap-3 pb-8">
          <Link
            to="/businesses"
            className="inline-flex h-11 items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={atLimit || uploading}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-[hsl(var(--ws-primary))] px-5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
          >
            Submit for verification
          </button>
        </div>
      </form>
    </AppWorkspaceShell>
  );
}
