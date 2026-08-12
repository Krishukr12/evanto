/** Shared venue matching profile tags for onboarding UIs (mirrors @venue-manager/validation). */

export const VENUE_AMENITY_TAGS = [
  'Parking',
  'Valet',
  'AC',
  'WiFi',
  'Stage',
  'Sound System',
  'Projector',
  'LED Screen',
  'DJ Ready',
  'Catering',
  'Outside Catering Allowed',
  'Bar',
  'Garden / Lawn',
  'Rooftop',
  'Bridal Room',
  'Guest Rooms',
  'Pool',
  'Power Backup',
  'Wheelchair Access',
  'Decoration Included',
] as const;

export const VENUE_FOOD_OPTIONS = [
  { id: 'veg', label: 'Veg' },
  { id: 'non_veg', label: 'Non-veg' },
  { id: 'jain', label: 'Jain' },
  { id: 'outside_catering', label: 'Outside catering allowed' },
] as const;

export const VENUE_AV_FEATURES = [
  { id: 'sound', label: 'Sound system' },
  { id: 'projector', label: 'Projector' },
  { id: 'led', label: 'LED screen' },
  { id: 'stage', label: 'Stage' },
  { id: 'dj', label: 'DJ ready' },
] as const;

export const VENUE_STYLE_TAGS = [
  'modern',
  'heritage',
  'luxury',
  'lawn',
  'rooftop',
  'rustic',
  'banquet',
  'resort',
] as const;

export type MatchingProfileState = {
  amenities: string[];
  indoorOutdoor: '' | 'INDOOR' | 'OUTDOOR' | 'EITHER';
  foodOptions: string[];
  parkingAvailable: boolean;
  parkingCapacity: string;
  roomsAvailable: boolean;
  roomsCount: string;
  avFeatures: string[];
  styleTags: string[];
};

export const emptyMatchingProfile = (): MatchingProfileState => ({
  amenities: [],
  indoorOutdoor: '',
  foodOptions: [],
  parkingAvailable: false,
  parkingCapacity: '',
  roomsAvailable: false,
  roomsCount: '',
  avFeatures: [],
  styleTags: [],
});

export function matchingProfileToPayload(profile: MatchingProfileState): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  if (profile.amenities.length) payload.amenities = profile.amenities;
  if (profile.indoorOutdoor) payload.indoorOutdoor = profile.indoorOutdoor;
  if (profile.foodOptions.length) payload.foodOptions = profile.foodOptions;
  payload.parkingAvailable = profile.parkingAvailable;
  if (profile.parkingCapacity.trim()) {
    const n = Number(profile.parkingCapacity);
    if (Number.isFinite(n) && n >= 0) payload.parkingCapacity = n;
  }
  payload.roomsAvailable = profile.roomsAvailable;
  if (profile.roomsCount.trim()) {
    const n = Number(profile.roomsCount);
    if (Number.isFinite(n) && n >= 0) payload.roomsCount = n;
  }
  if (profile.avFeatures.length) payload.avFeatures = profile.avFeatures;
  if (profile.styleTags.length) payload.styleTags = profile.styleTags;
  return payload;
}

function toggleIn(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((x) => x !== value) : [...list, value];
}

type Props = {
  value: MatchingProfileState;
  onChange: (next: MatchingProfileState) => void;
  inputClass?: string;
  labelClass?: string;
};

export function VenueMatchingProfileFields({
  value,
  onChange,
  inputClass = 'mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100',
  labelClass = 'text-xs font-semibold uppercase tracking-[0.12em] text-slate-500',
}: Props) {
  const set = (patch: Partial<MatchingProfileState>) => onChange({ ...value, ...patch });

  return (
    <div className="space-y-4">
      <div>
        <p className={labelClass}>Indoor / outdoor</p>
        <select
          className={inputClass}
          value={value.indoorOutdoor}
          onChange={(e) =>
            set({ indoorOutdoor: e.target.value as MatchingProfileState['indoorOutdoor'] })
          }
        >
          <option value="">Select…</option>
          <option value="INDOOR">Indoor</option>
          <option value="OUTDOOR">Outdoor</option>
          <option value="EITHER">Both / either</option>
        </select>
      </div>

      <div>
        <p className={labelClass}>Amenities</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {VENUE_AMENITY_TAGS.map((tag) => {
            const on = value.amenities.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                onClick={() => set({ amenities: toggleIn(value.amenities, tag) })}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                  on
                    ? 'border-teal-300 bg-teal-50 text-teal-900'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {tag}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <p className={labelClass}>Food options</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {VENUE_FOOD_OPTIONS.map((opt) => {
            const on = value.foodOptions.includes(opt.id);
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => set({ foodOptions: toggleIn(value.foodOptions, opt.id) })}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                  on
                    ? 'border-teal-300 bg-teal-50 text-teal-900'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={value.parkingAvailable}
            onChange={(e) => set({ parkingAvailable: e.target.checked })}
          />
          Parking available
        </label>
        <div>
          <label className={labelClass}>Parking capacity</label>
          <input
            className={inputClass}
            type="number"
            min={0}
            value={value.parkingCapacity}
            disabled={!value.parkingAvailable}
            onChange={(e) => set({ parkingCapacity: e.target.value })}
            placeholder="Cars"
          />
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={value.roomsAvailable}
            onChange={(e) => set({ roomsAvailable: e.target.checked })}
          />
          Guest / bridal rooms
        </label>
        <div>
          <label className={labelClass}>Rooms count</label>
          <input
            className={inputClass}
            type="number"
            min={0}
            value={value.roomsCount}
            disabled={!value.roomsAvailable}
            onChange={(e) => set({ roomsCount: e.target.value })}
          />
        </div>
      </div>

      <div>
        <p className={labelClass}>AV features</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {VENUE_AV_FEATURES.map((opt) => {
            const on = value.avFeatures.includes(opt.id);
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => set({ avFeatures: toggleIn(value.avFeatures, opt.id) })}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                  on
                    ? 'border-teal-300 bg-teal-50 text-teal-900'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <p className={labelClass}>Style tags</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {VENUE_STYLE_TAGS.map((tag) => {
            const on = value.styleTags.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                onClick={() => set({ styleTags: toggleIn(value.styleTags, tag) })}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium capitalize ${
                  on
                    ? 'border-teal-300 bg-teal-50 text-teal-900'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {tag}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
