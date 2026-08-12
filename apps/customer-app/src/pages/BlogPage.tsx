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
          <div className="ds-rule-accent mb-4" />
          <h1 className="ds-heading-lg mb-8">Planning guides</h1>
          {loading ? (
            <p className="ds-body">Loading…</p>
          ) : posts.length === 0 ? (
            <p className="ds-body">No articles yet.</p>
          ) : (
            <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {posts.map((post) => (
                <Link key={post.id} to={`/blog/${post.slug}`} className="group">
                  <div className="relative mb-4 aspect-[16/10] overflow-hidden rounded-card bg-surface">
                    <BlogCardImage src={post.coverImage} alt={post.title} />
                  </div>
                  <h2 className="ds-heading-md mb-2 group-hover:text-primary">{post.title}</h2>
                  {post.excerpt && <p className="ds-body-sm line-clamp-3">{post.excerpt}</p>}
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
