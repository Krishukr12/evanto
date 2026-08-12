import { useEffect, useState } from 'react';
import { fetchApiOptional } from '@/lib/api';
import { ReviewsSection } from './customer-reviews';

interface Review {
  id: string;
  rating: number;
  title?: string;
  comment?: string;
  user: { firstName: string; lastName: string };
  venue: { name: string; city?: { name: string } };
}

export function CustomerReviews() {
  const [reviews, setReviews] = useState<Review[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = (await fetchApiOptional<Review[]>('/reviews')) || [];
        if (!cancelled) setReviews(data);
      } catch {
        if (!cancelled) setReviews([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return <ReviewsSection reviews={reviews} />;
}
