export interface VenueDetail {
  id: string;
  name: string;
  slug: string;
  description: string;
  shortDescription?: string | null;
  type: string;
  status: string;
  address: string;
  pincode: string;
  latitude: number;
  longitude: number;
  capacityMin: number;
  capacityMax: number;
  areaSqFt?: number | null;
  rating: number;
  reviewCount: number;
  isFeatured: boolean;
  isTrending: boolean;
  basePrice: string | number;
  currency: string;
  contactPhone?: string | null;
  contactEmail?: string | null;
  policies?: string | null;
  bookingCount: number;
  viewCount: number;
  city: { id: string; name: string; slug: string; state: string };
  images: { id: string; url: string; caption?: string | null; isPrimary: boolean; sortOrder: number }[];
  amenities: { amenity: { id: string; name: string; icon?: string | null } }[];
  packages: {
    id: string;
    name: string;
    description?: string | null;
    type: string;
    price: string | number;
    minGuests?: number | null;
    maxGuests?: number | null;
    isPopular: boolean;
  }[];
  reviews: {
    id: string;
    rating: number;
    title?: string | null;
    comment?: string | null;
    pros?: string | null;
    createdAt: string;
    user: { firstName: string; lastName: string; avatar?: string | null };
  }[];
  owner: { firstName: string; lastName: string; phone?: string | null };
}

export interface VenueVendor {
  id: string;
  businessName: string;
  category: string;
  description?: string | null;
  rating: number;
  reviewCount: number;
  city?: string | null;
  services: {
    id: string;
    name: string;
    description?: string | null;
    basePrice: string | number;
    unit: string;
  }[];
}

export interface AvailabilitySlot {
  id: string;
  date: string;
  isAvailable: boolean;
  price?: string | number | null;
  notes?: string | null;
}
