import { useEffect, useState } from 'react';
import { Utensils, Camera, Music, Sparkles, Truck, Cake, Lightbulb, Package } from 'lucide-react';
import { formatCurrency } from '@venue-manager/utils';
import { Badge } from '@/components/design-system';
import { fetchApiClient } from '@/lib/api';
import type { VenueVendor } from '@/types/venue';

const CATEGORY_ICONS: Record<string, typeof Utensils> = {
  CATERING: Utensils,
  DECORATION: Sparkles,
  PHOTOGRAPHY: Camera,
  MUSIC: Music,
  LIGHTING: Lightbulb,
  CAKE: Cake,
  RETURN_GIFT: Package,
  TRANSPORT: Truck,
  OTHER: Package,
};

interface VenueVendorsProps {
  venueSlug: string;
  cityName: string;
}

export function VenueVendors({ venueSlug, cityName }: VenueVendorsProps) {
  const [vendors, setVendors] = useState<VenueVendor[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetchApiClient<VenueVendor[]>(`/venues/${venueSlug}/vendors`)
      .then((data) => {
        if (!cancelled) setVendors(data);
      })
      .catch(() => {
        if (!cancelled) setVendors([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [venueSlug]);

  if (loading) {
    return (
      <div>
        <h2 className="ds-heading-md mb-6">Services at this location</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-32 animate-pulse border border-border bg-surface" />
          ))}
        </div>
      </div>
    );
  }

  if (vendors.length === 0) {
    return (
      <div>
        <h2 className="ds-heading-md mb-2">Services at this location</h2>
        <p className="ds-body-sm">No verified vendors listed in {cityName} yet. Check back soon.</p>
      </div>
    );
  }

  const grouped = vendors.reduce<Record<string, VenueVendor[]>>((acc, vendor) => {
    const key = vendor.category;
    if (!acc[key]) acc[key] = [];
    acc[key].push(vendor);
    return acc;
  }, {});

  return (
    <div>
      <p className="ds-section-label mb-2">At this location</p>
      <h2 className="ds-heading-md mb-2">Vendors &amp; services</h2>
      <p className="ds-body-sm mb-8 max-w-xl">
        Verified partners serving {cityName} — add services directly when you book this venue.
      </p>

      <div className="space-y-10">
        {Object.entries(grouped).map(([category, list]) => {
          const Icon = CATEGORY_ICONS[category] || Package;
          const label = category.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

          return (
            <div key={category}>
              <div className="mb-4 flex items-center gap-2">
                <Icon className="h-4 w-4 text-primary" strokeWidth={1.5} />
                <h3 className="font-display text-lg text-foreground">{label}</h3>
                <span className="text-xs text-subtle">· {list.length} vendor{list.length > 1 ? 's' : ''}</span>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {list.map((vendor) => (
                  <div key={vendor.id} className="border border-border bg-card p-5">
                    <div className="mb-3 flex items-start justify-between gap-2">
                      <div>
                        <p className="font-medium text-foreground">{vendor.businessName}</p>
                        {vendor.description && (
                          <p className="ds-body-sm mt-1 line-clamp-2">{vendor.description}</p>
                        )}
                      </div>
                      <Badge variant="default">★ {vendor.rating.toFixed(1)}</Badge>
                    </div>

                    {vendor.services.length > 0 ? (
                      <ul className="space-y-2 border-t border-border pt-3">
                        {vendor.services.map((service) => (
                          <li key={service.id} className="flex items-start justify-between gap-3 text-sm">
                            <span className="text-muted-foreground">{service.name}</span>
                            <span className="shrink-0 font-medium text-foreground">
                              {formatCurrency(Number(service.basePrice))}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="border-t border-border pt-3 text-xs text-subtle">Contact for pricing</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
