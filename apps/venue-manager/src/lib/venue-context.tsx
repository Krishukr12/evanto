import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { fetchOwnerBusinesses, type OwnerBusinessListItem } from './owner';
import { useAuth } from './auth';

export const ALL_VENUES = 'all' as const;
export type VenueSelection = typeof ALL_VENUES | string;

const STORAGE_KEY = 'vm_selected_venue';

interface VenueContextValue {
  venues: OwnerBusinessListItem[];
  loading: boolean;
  selectedId: VenueSelection;
  setSelectedId: (id: VenueSelection) => void;
  selectedVenue: OwnerBusinessListItem | null;
  isAllVenues: boolean;
  /** Pass to APIs — undefined means all venues */
  businessIdParam: string | undefined;
  scopeLabel: string;
  refreshVenues: () => Promise<void>;
}

const VenueContext = createContext<VenueContextValue | null>(null);

function readStored(): VenueSelection {
  if (typeof window === 'undefined') return ALL_VENUES;
  try {
    return (window.localStorage.getItem(STORAGE_KEY) as VenueSelection) || ALL_VENUES;
  } catch {
    return ALL_VENUES;
  }
}

function writeStored(id: VenueSelection) {
  try {
    window.localStorage.setItem(STORAGE_KEY, id);
  } catch {
    /* ignore */
  }
}

export function VenueProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [venues, setVenues] = useState<OwnerBusinessListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedIdState] = useState<VenueSelection>(readStored);

  const refreshVenues = useCallback(async () => {
    if (!user || user.mustChangePassword) {
      setVenues([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const list = await fetchOwnerBusinesses();
      setVenues(list);
      setSelectedIdState((prev) => {
        if (prev !== ALL_VENUES && !list.some((v) => v.id === prev)) {
          const next = list.length === 1 ? list[0]!.id : ALL_VENUES;
          writeStored(next);
          return next;
        }
        if (prev === ALL_VENUES && list.length === 1) {
          writeStored(list[0]!.id);
          return list[0]!.id;
        }
        return prev;
      });
    } catch {
      setVenues([]);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void refreshVenues();
  }, [refreshVenues]);

  const setSelectedId = useCallback((id: VenueSelection) => {
    setSelectedIdState(id);
    writeStored(id);
  }, []);

  const selectedVenue = useMemo(
    () => (selectedId === ALL_VENUES ? null : venues.find((v) => v.id === selectedId) || null),
    [selectedId, venues],
  );

  const isAllVenues = selectedId === ALL_VENUES;
  const businessIdParam = isAllVenues ? undefined : selectedId;

  const scopeLabel = useMemo(() => {
    if (isAllVenues) {
      return venues.length > 1 ? `All venues (${venues.length})` : 'All venues';
    }
    return selectedVenue?.businessName || 'Selected venue';
  }, [isAllVenues, venues.length, selectedVenue]);

  const value = useMemo(
    () => ({
      venues,
      loading,
      selectedId,
      setSelectedId,
      selectedVenue,
      isAllVenues,
      businessIdParam,
      scopeLabel,
      refreshVenues,
    }),
    [
      venues,
      loading,
      selectedId,
      setSelectedId,
      selectedVenue,
      isAllVenues,
      businessIdParam,
      scopeLabel,
      refreshVenues,
    ],
  );

  return <VenueContext.Provider value={value}>{children}</VenueContext.Provider>;
}

export function useVenue() {
  const ctx = useContext(VenueContext);
  if (!ctx) throw new Error('useVenue must be used within VenueProvider');
  return ctx;
}
