import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { Container, Section } from '@/components/design-system';
import { BlogCardImage } from '@/components/home/blog-card-image';
import { fetchApiOptional } from '@/lib/api';

interface BlogPost {
  id: string;
  title: string;
  slug: string;
  excerpt?: string;
  coverImage?: string;
  publishedAt?: string;
}

export function BlogPage() {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const data = (await fetchApiOptional<BlogPost[]>('/blog')) || [];
      if (!cancelled) {
        setPosts(data);
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <Section>
        <Container>
          <p className="ds-section-label">Journal</p>
          <h1 className="ds-heading-lg mb-10">Planning guides</h1>
          {loading ? (
            <p className="ds-body">Loading…</p>
          ) : posts.length === 0 ? (
            <p className="ds-body">No articles yet.</p>
          ) : (
            <div className="grid gap-[19px] sm:grid-cols-2 lg:grid-cols-3">
              {posts.map((post, i) => (
                <Link
                  key={post.id}
                  to={`/blog/${post.slug}`}
                  className="group border border-border bg-card transition-all duration-normal hover:-translate-y-1 hover:shadow-card-hover"
                >
                  <div className="relative aspect-[1.32/1] overflow-hidden bg-surface">
                    <BlogCardImage src={post.coverImage} alt={post.title} index={i} />
                  </div>
                  <div className="p-5">
                    <h2 className="font-display text-[1.625rem] font-semibold leading-none group-hover:text-primary">
                      {post.title}
                    </h2>
                    {post.excerpt && (
                      <p className="ds-body-sm mt-3 line-clamp-3">{post.excerpt}</p>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Container>
      </Section>
      <Footer />
    </div>
  );
}
