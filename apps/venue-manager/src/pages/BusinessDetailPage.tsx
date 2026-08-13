import { Link, useLocation, useParams } from 'react-router-dom';
import { useEffect, useState, type DragEvent } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Building2,
  GripVertical,
  Loader2,
  RefreshCw,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { StatusBadge } from '@venue-manager/ui';
import { AppWorkspaceShell } from '@/components/workspace-shell';
import { venueManagerNavGroups } from '@/lib/nav';
import { useAuth } from '@/lib/auth';
import { formatSaasApiError } from '@/lib/saas-errors';
import { MAX_IMAGE_UPLOAD_MB } from '@/lib/api';
import { useVenue } from '@/lib/venue-context';
import {
  addBusinessImage,
  addBusinessPackage,
  deleteBusinessImage,
  fetchOwnerBusiness,
  formatMoney,
  reorderBusinessImages,
  setBusinessAvailability,
  setBusinessImagePrimary,
  updateOwnerBusiness,
  type OwnerBusinessDetail,
} from '@/lib/owner';
import {
  VenueMatchingProfileFields,
  emptyMatchingProfile,
  matchingProfileToPayload,
  type MatchingProfileState,
} from '@/components/venue-matching-profile-fields';

function profileFromBusiness(data: OwnerBusinessDetail): MatchingProfileState {
  const amenities = Array.isArray(data.amenities)
    ? data.amenities.map(String)
    : [];
  const foodOptions = Array.isArray((data as { foodOptions?: unknown }).foodOptions)
    ? ((data as { foodOptions: unknown[] }).foodOptions).map(String)
    : [];
  const avFeatures = Array.isArray((data as { avFeatures?: unknown }).avFeatures)
    ? ((data as { avFeatures: unknown[] }).avFeatures).map(String)
    : [];
  const styleTags = Array.isArray((data as { styleTags?: unknown }).styleTags)
    ? ((data as { styleTags: unknown[] }).styleTags).map(String)
    : [];
  const indoor = (data as { indoorOutdoor?: string | null }).indoorOutdoor;
  return {
    amenities,
    indoorOutdoor:
      indoor === 'INDOOR' || indoor === 'OUTDOOR' || indoor === 'EITHER' ? indoor : '',
    foodOptions,
    parkingAvailable: Boolean((data as { parkingAvailable?: boolean }).parkingAvailable),
    parkingCapacity:
      (data as { parkingCapacity?: number | null }).parkingCapacity != null
        ? String((data as { parkingCapacity?: number }).parkingCapacity)
        : '',
    roomsAvailable: Boolean((data as { roomsAvailable?: boolean }).roomsAvailable),
    roomsCount:
      (data as { roomsCount?: number | null }).roomsCount != null
        ? String((data as { roomsCount?: number }).roomsCount)
        : '',
    avFeatures,
    styleTags,
  };
}

export function BusinessDetailPage() {
  const { id = '' } = useParams();
  const location = useLocation();
  const justSubmitted = Boolean(
    (location.state as { justSubmitted?: boolean } | null)?.justSubmitted,
  );
  const { user, logout } = useAuth();
  const { setSelectedId } = useVenue();
  const [business, setBusiness] = useState<OwnerBusinessDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [description, setDescription] = useState('');
  const [basePrice, setBasePrice] = useState('');
  const [matchingProfile, setMatchingProfile] = useState<MatchingProfileState>(emptyMatchingProfile);
  const [pkgName, setPkgName] = useState('');
  const [pkgPrice, setPkgPrice] = useState('');
  const [availDate, setAvailDate] = useState('');
  const [availOpen, setAvailOpen] = useState(true);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const [fileDropActive, setFileDropActive] = useState(false);
  const [galleryError, setGalleryError] = useState<string | null>(null);

  const load = async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchOwnerBusiness(id);
      setBusiness(data);
      setSelectedId(id);
      setDescription(data.description || data.shortDescription || '');
      setBasePrice(data.basePrice != null ? String(data.basePrice) : '');
      setMatchingProfile(profileFromBusiness(data));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load business');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const saveProfile = async () => {
    if (!id) return;
    setSaving(true);
    setError(null);
    try {
      const payload: Record<string, unknown> = {
        description: description.trim() || undefined,
        ...matchingProfileToPayload(matchingProfile),
      };
      if (basePrice) payload.basePrice = Number(basePrice);
      await updateOwnerBusiness(id, payload);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const addPackage = async () => {
    if (!id || !pkgName.trim() || !pkgPrice) return;
    setSaving(true);
    try {
      await addBusinessPackage(id, { name: pkgName.trim(), price: Number(pkgPrice) });
      setPkgName('');
      setPkgPrice('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add package');
    } finally {
      setSaving(false);
    }
  };

  const saveAvailability = async () => {
    if (!id || !availDate) return;
    setSaving(true);
    try {
      await setBusinessAvailability(id, { date: availDate, isAvailable: availOpen });
      setAvailDate('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update availability');
    } finally {
      setSaving(false);
    }
  };

  const onUpload = async (files: FileList | File[] | null) => {
    if (!id || !files) return;
    const list = Array.from(files).filter((f) => f.type.startsWith('image/')).slice(0, 8);
    if (!list.length) return;
    setSaving(true);
    setGalleryError(null);
    try {
      let hasImages = Boolean((business?.images || []).length);
      for (const file of list) {
        await addBusinessImage(id, file, { isPrimary: !hasImages });
        hasImages = true;
      }
      await load();
    } catch (err) {
      setGalleryError(formatSaasApiError(err, 'Upload failed'));
    } finally {
      setSaving(false);
    }
  };

  const applyImages = (
    images: Array<{
      id: string;
      url: string;
      caption?: string | null;
      isPrimary: boolean;
      sortOrder?: number;
    }>,
  ) => {
    setBusiness((prev) => (prev ? { ...prev, images } : prev));
  };

  const onSetThumbnail = async (imageId: string) => {
    if (!id) return;
    setSaving(true);
    setError(null);
    try {
      applyImages(await setBusinessImagePrimary(id, imageId));
    } catch (err) {
      setError(formatSaasApiError(err, 'Could not set thumbnail'));
    } finally {
      setSaving(false);
    }
  };

  const persistOrder = async (
    reordered: Array<{
      id: string;
      url: string;
      caption?: string | null;
      isPrimary: boolean;
      sortOrder?: number;
    }>,
  ) => {
    if (!id) return;
    applyImages(reordered.map((img, i) => ({ ...img, sortOrder: i })));
    setSaving(true);
    setError(null);
    try {
      applyImages(await reorderBusinessImages(id, reordered.map((img) => img.id)));
    } catch (err) {
      setError(formatSaasApiError(err, 'Could not reorder photos'));
      await load();
    } finally {
      setSaving(false);
    }
  };

  const sortedImages = [...(business?.images || [])].sort(
    (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0),
  );

  const onMoveImage = async (index: number, direction: -1 | 1) => {
    const next = index + direction;
    if (next < 0 || next >= sortedImages.length) return;
    const reordered = [...sortedImages];
    const tmp = reordered[index]!;
    reordered[index] = reordered[next]!;
    reordered[next] = tmp;
    await persistOrder(reordered);
  };

  const onDropReorder = async (from: number, to: number) => {
    if (from === to || from < 0 || to < 0 || from >= sortedImages.length || to >= sortedImages.length) {
      return;
    }
    const reordered = [...sortedImages];
    const [moved] = reordered.splice(from, 1);
    if (!moved) return;
    reordered.splice(to, 0, moved);
    await persistOrder(reordered);
  };

  const onDeleteImage = async (imageId: string) => {
    if (!id) return;
    if (!window.confirm('Remove this photo from the gallery?')) return;
    setSaving(true);
    setError(null);
    try {
      applyImages(await deleteBusinessImage(id, imageId));
    } catch (err) {
      setError(formatSaasApiError(err, 'Could not delete photo'));
    } finally {
      setSaving(false);
    }
  };

  const onGalleryDragOver = (e: DragEvent) => {
    e.preventDefault();
    if (Array.from(e.dataTransfer.types).includes('Files')) {
      setFileDropActive(true);
    }
  };

  const onGalleryDragLeave = (e: DragEvent) => {
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setFileDropActive(false);
  };

  const onGalleryFileDrop = (e: DragEvent) => {
    e.preventDefault();
    setFileDropActive(false);
    if (e.dataTransfer.files?.length) {
      void onUpload(e.dataTransfer.files);
    }
  };

  if (!user) return null;

  return (
    <AppWorkspaceShell
      title="Evanto"
      tagline="Venue CRM workspace"
      brandIcon={<Building2 className="h-5 w-5 text-white" />}
      navGroups={venueManagerNavGroups}
      userName={`${user.firstName} ${user.lastName}`}
      userEmail={user.email}
      userInitials={`${user.firstName[0]}${user.lastName[0]}`}
      onLogout={logout}
    >
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Link
              to="/businesses"
              className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              All businesses
            </Link>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              {loading ? 'Loading…' : business?.businessName || 'Business'}
            </h1>
            {business ? (
              <p className="mt-1 text-sm text-slate-500">
                {business.city}, {business.state} · {business.type.replace(/_/g, ' ')}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
        </div>

        {justSubmitted || business?.status === 'PENDING_VERIFICATION' ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <p className="font-semibold">Submitted for Super Admin review</p>
            <p className="mt-0.5 opacity-90">
              This venue stays pending until approved. You’ll get a notification once it’s live.
            </p>
          </div>
        ) : null}

        {loading ? (
          <div className="ws-card px-6 py-12 text-center text-sm text-slate-500">Loading…</div>
        ) : error && !business ? (
          <div className="ws-card px-6 py-12 text-center text-sm text-red-600">{error}</div>
        ) : business ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={business.status} />
              {error ? <p className="text-xs text-red-600">{error}</p> : null}
            </div>

            <section className="ws-card space-y-4 p-5">
              <h2 className="text-sm font-semibold text-slate-900">Listing details</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
                    Description
                  </label>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    disabled={business.status !== 'APPROVED'}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-400 disabled:bg-slate-50"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
                    Base price (₹)
                  </label>
                  <input
                    type="number"
                    value={basePrice}
                    onChange={(e) => setBasePrice(e.target.value)}
                    disabled={business.status !== 'APPROVED'}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-400 disabled:bg-slate-50"
                  />
                </div>
              </div>
              <div className={business.status !== 'APPROVED' ? 'pointer-events-none opacity-60' : ''}>
                <h3 className="mb-3 text-sm font-semibold text-slate-900">Venue matching profile</h3>
                <VenueMatchingProfileFields
                  value={matchingProfile}
                  onChange={setMatchingProfile}
                />
              </div>
              <div className="flex items-end">
                <button
                  type="button"
                  disabled={saving || business.status !== 'APPROVED'}
                  onClick={() => void saveProfile()}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  Save changes
                </button>
              </div>
              {business.status !== 'APPROVED' ? (
                <p className="text-xs text-amber-700">
                  Only approved businesses can update pricing, matching profile, and media.
                </p>
              ) : null}
            </section>

            {business.status === 'APPROVED' ? (
              <>
                <section className="ws-card space-y-4 p-5">
                  <h2 className="text-sm font-semibold text-slate-900">Packages</h2>
                  <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                    {(business.packages || []).length === 0 ? (
                      <li className="px-4 py-6 text-center text-sm text-slate-500">No packages yet</li>
                    ) : (
                      (business.packages || []).map((p) => (
                        <li key={p.id} className="flex justify-between gap-3 px-4 py-3 text-sm">
                          <span className="font-medium text-slate-900">{p.name}</span>
                          <span className="text-slate-600">{formatMoney(p.price)}</span>
                        </li>
                      ))
                    )}
                  </ul>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <input
                      value={pkgName}
                      onChange={(e) => setPkgName(e.target.value)}
                      placeholder="Package name"
                      className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                    />
                    <input
                      type="number"
                      value={pkgPrice}
                      onChange={(e) => setPkgPrice(e.target.value)}
                      placeholder="Price"
                      className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                    />
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void addPackage()}
                      className="rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Add package
                    </button>
                  </div>
                </section>

                <section className="ws-card space-y-4 p-5">
                  <h2 className="text-sm font-semibold text-slate-900">Availability</h2>
                  <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                    {(business.availability || []).slice(0, 8).length === 0 ? (
                      <li className="px-4 py-6 text-center text-sm text-slate-500">No overrides set</li>
                    ) : (
                      (business.availability || []).slice(0, 8).map((a) => (
                        <li key={a.id} className="flex justify-between gap-3 px-4 py-3 text-sm">
                          <span>{new Date(a.date).toLocaleDateString('en-IN')}</span>
                          <span
                            className={`text-xs font-semibold ${
                              a.isAvailable ? 'text-emerald-600' : 'text-red-600'
                            }`}
                          >
                            {a.isAvailable ? 'Available' : 'Blocked'}
                          </span>
                        </li>
                      ))
                    )}
                  </ul>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <input
                      type="date"
                      value={availDate}
                      onChange={(e) => setAvailDate(e.target.value)}
                      className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                    />
                    <select
                      value={availOpen ? 'open' : 'blocked'}
                      onChange={(e) => setAvailOpen(e.target.value === 'open')}
                      className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                    >
                      <option value="open">Available</option>
                      <option value="blocked">Blocked</option>
                    </select>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void saveAvailability()}
                      className="rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Save date
                    </button>
                  </div>
                </section>

                <section
                  className={`ws-card space-y-4 p-5 transition ${
                    fileDropActive
                      ? 'border-[hsl(var(--ws-primary))] ring-2 ring-[rgb(5_91_101_/0.2)]'
                      : ''
                  }`}
                  onDragOver={onGalleryDragOver}
                  onDragLeave={onGalleryDragLeave}
                  onDrop={onGalleryFileDrop}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-semibold text-[hsl(var(--ws-ink))]">Gallery</h2>
                      <p className="mt-0.5 text-xs text-[hsl(var(--ws-ink-muted))]">
                        JPEG, PNG, WebP, or AVIF · max {MAX_IMAGE_UPLOAD_MB} MB each
                      </p>
                    </div>
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[hsl(var(--ws-surface-muted))] bg-white px-3 py-2 text-xs font-semibold text-[hsl(var(--ws-ink))] hover:bg-[hsl(var(--ws-canvas))]">
                      {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                      Upload
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        disabled={saving}
                        onChange={(e) => {
                          void onUpload(e.target.files);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                  {galleryError ? (
                    <div
                      role="alert"
                      className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                    >
                      {galleryError}
                    </div>
                  ) : null}
                  {fileDropActive ? (
                    <div className="rounded-xl border border-dashed border-[hsl(var(--ws-primary))] bg-[rgb(232_243_244)] px-4 py-8 text-center text-sm font-medium text-[hsl(var(--ws-primary))]">
                      Drop images to upload
                    </div>
                  ) : null}
                  {sortedImages.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[hsl(var(--ws-mist))] bg-[hsl(var(--ws-canvas))] px-4 py-10 text-center text-sm text-[hsl(var(--ws-ink-muted))]">
                      No images yet — upload or drag photos here.
                    </div>
                  ) : (
                    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {sortedImages.map((img, index, list) => (
                        <li
                          key={img.id}
                          draggable={!saving}
                          onDragStart={(e) => {
                            setDragIndex(index);
                            e.dataTransfer.effectAllowed = 'move';
                            e.dataTransfer.setData('text/plain', String(index));
                          }}
                          onDragEnd={() => {
                            setDragIndex(null);
                            setDropIndex(null);
                          }}
                          onDragOver={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            e.dataTransfer.dropEffect = 'move';
                            if (dragIndex !== null && dropIndex !== index) setDropIndex(index);
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            const from =
                              dragIndex ??
                              Number.parseInt(e.dataTransfer.getData('text/plain'), 10);
                            setDragIndex(null);
                            setDropIndex(null);
                            if (Number.isFinite(from)) void onDropReorder(from, index);
                          }}
                          className={`overflow-hidden rounded-xl border bg-white transition ${
                            dropIndex === index
                              ? 'border-[hsl(var(--ws-primary))] ring-2 ring-[rgb(5_91_101_/0.2)]'
                              : 'border-[hsl(var(--ws-surface-muted))]'
                          } ${dragIndex === index ? 'opacity-50' : ''} ${
                            saving ? 'cursor-wait' : 'cursor-grab active:cursor-grabbing'
                          }`}
                        >
                          <div className="relative">
                            <img
                              src={img.url}
                              alt={img.caption || ''}
                              className="pointer-events-none aspect-video w-full object-cover"
                              draggable={false}
                            />
                            <span className="absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-md bg-black/55 text-white">
                              <GripVertical className="h-4 w-4" />
                            </span>
                            {img.isPrimary ? (
                              <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-md bg-[hsl(var(--ws-primary))] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                                <Star className="h-3 w-3 fill-current" />
                                Thumbnail
                              </span>
                            ) : (
                              <span className="absolute left-2 top-2 rounded-md bg-black/55 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                                #{index + 1}
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 px-2 py-2">
                            <button
                              type="button"
                              disabled={saving || index === 0}
                              onClick={() => void onMoveImage(index, -1)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[hsl(var(--ws-surface-muted))] text-[hsl(var(--ws-ink-muted))] hover:bg-[hsl(var(--ws-canvas))] disabled:opacity-40"
                              title="Move earlier"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={saving || index === list.length - 1}
                              onClick={() => void onMoveImage(index, 1)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[hsl(var(--ws-surface-muted))] text-[hsl(var(--ws-ink-muted))] hover:bg-[hsl(var(--ws-canvas))] disabled:opacity-40"
                              title="Move later"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={saving || img.isPrimary}
                              onClick={() => void onSetThumbnail(img.id)}
                              className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-lg border border-[hsl(var(--ws-surface-muted))] px-2 text-[11px] font-semibold text-[hsl(var(--ws-ink))] hover:bg-[hsl(var(--ws-canvas))] disabled:opacity-50"
                            >
                              <Star className="h-3 w-3" />
                              {img.isPrimary ? 'Thumbnail' : 'Set thumbnail'}
                            </button>
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => void onDeleteImage(img.id)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[hsl(var(--ws-surface-muted))] text-[hsl(var(--ws-ink-muted))] hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                              title="Remove photo"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </>
            ) : null}
          </>
        ) : null}
      </div>
    </AppWorkspaceShell>
  );
}
