import { Link } from 'react-router-dom';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { Container, Button } from '@/components/design-system';

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex flex-1 items-center justify-center">
        <Container className="py-16 text-center">
          <p className="ds-eyebrow">404</p>
          <h1 className="ds-heading-xl mb-3 mt-4">Page not found</h1>
          <div className="mx-auto mb-6 h-px w-16 bg-primary" />
          <p className="ds-body mb-8">The page you are looking for does not exist.</p>
          <Link to="/">
            <Button>Go home</Button>
          </Link>
        </Container>
      </main>
      <Footer />
    </div>
  );
}
