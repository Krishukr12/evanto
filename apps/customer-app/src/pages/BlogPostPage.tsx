import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { Container, Section } from '@/components/design-system';
import { fetchApiOptional } from '@/lib/api';

interface BlogPost {
  id: string;
  title: string;
  slug: string;
  content?: string;
  excerpt?: string;
  author?: string;
  publishedAt?: string;
}

export function BlogPostPage() {
  const { slug = '' } = useParams();
  const [post, setPost] = useState<BlogPost | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const data = await fetchApiOptional<BlogPost>(`/blog/${slug}`);
      if (!cancelled) {
        setPost(data);
        setLoading(false);
        if (data?.title) document.title = `${data.title} — Evanto`;
      }
    })();
    return () => { cancelled = true; };
  }, [slug]);

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <Section>
        <Container className="max-w-3xl">
          <Link to="/blog" className="ds-nav-link mb-8 inline-block">← Journal</Link>
          {loading ? (
            <p className="ds-body">Loading…</p>
          ) : !post ? (
            <p className="ds-body">Article not found.</p>
          ) : (
            <article>
              <p className="ds-section-label">Journal</p>
              <div className="ds-rule-accent mb-5" />
              <h1 className="ds-heading-xl mb-4">{post.title}</h1>
              {(post.author || post.publishedAt) && (
                <p className="mb-6 text-xs font-medium uppercase tracking-wider text-subtle">
                  {post.author}
                  {post.author && post.publishedAt ? ' · ' : ''}
                  {post.publishedAt
                    ? new Date(post.publishedAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                      })
                    : ''}
                </p>
              )}
              {post.excerpt && <p className="ds-body mb-8 text-lg">{post.excerpt}</p>}
              {post.content ? (
                <div className="ds-body prose prose-neutral max-w-none whitespace-pre-wrap">{post.content}</div>
              ) : null}
            </article>
          )}
        </Container>
      </Section>
      <Footer />
    </div>
  );
}
