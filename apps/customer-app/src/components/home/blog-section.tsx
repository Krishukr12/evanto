import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { fetchApiOptional } from '@/lib/api';
import { Container, Section, SectionHeader } from '@/components/design-system';
import { BlogCardImage } from './blog-card-image';

interface BlogPost {
  id: string;
  title: string;
  slug: string;
  excerpt?: string;
  author?: string;
  coverImage?: string;
  publishedAt?: string;
}

export function BlogSection() {
  const [posts, setPosts] = useState<BlogPost[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = (await fetchApiOptional<BlogPost[]>('/blog')) || [];
        if (!cancelled) setPosts(data);
      } catch {
        if (!cancelled) setPosts([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (posts.length === 0) return null;

  const [featured, ...rest] = posts.slice(0, 3);

  return (
    <Section surface className="border-t border-border">
      <Container>
        <SectionHeader
          index="06"
          label="Journal"
          title="Planning guides"
          description="Essays on décor, catering, and choosing the right hall."
          action={
            <Link
              to="/blog"
              className="ds-link-underline hidden items-center gap-1 pb-0.5 text-sm font-medium text-foreground sm:inline-flex"
            >
              All articles <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        />

        <div className="grid gap-8 md:grid-cols-3">
          {featured && (
            <Link to={`/blog/${featured.slug}`} className="group md:col-span-2">
              <div className="relative mb-4 aspect-[16/10] overflow-hidden rounded-card bg-surface">
                <BlogCardImage src={featured.coverImage} alt={featured.title} index={0} />
              </div>
              <h3 className="ds-heading-md mb-2 group-hover:text-primary">{featured.title}</h3>
              {featured.excerpt && <p className="ds-body-sm line-clamp-2">{featured.excerpt}</p>}
            </Link>
          )}
          <div className="flex flex-col gap-6">
            {rest.map((post) => (
              <Link key={post.id} to={`/blog/${post.slug}`} className="group">
                <h3 className="mb-1 font-display text-lg leading-snug group-hover:text-primary">{post.title}</h3>
                {post.excerpt && <p className="ds-body-sm line-clamp-2">{post.excerpt}</p>}
              </Link>
            ))}
          </div>
        </div>
      </Container>
    </Section>
  );
}
