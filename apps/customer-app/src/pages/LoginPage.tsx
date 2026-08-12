import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { Container, Button, Input } from '@/components/design-system';
import { useAuth, ApiError } from '@/lib/auth';
import { fadeUp, staggerContainer } from '@/lib/motion';
import { buildDashboardHandoffUrl } from '@/lib/dashboard-url';

export function LoginPage() {
  const { login, user } = useAuth();
  const [searchParams] = useSearchParams();
  const redirectTo = searchParams.get('redirect') || '/app/events';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  if (user) {
    return (
      <div className="flex min-h-screen flex-col">
        <Header />
        <main className="flex flex-1 items-center justify-center bg-surface">
          <Container className="py-16 text-center">
            <p className="ds-heading-md mb-2">Welcome back, {user.firstName}</p>
            <p className="ds-body mb-6">You are already signed in.</p>
            <Link to={buildDashboardHandoffUrl(redirectTo, user, { accessToken: '', refreshToken: '' })}>
              <Button>Open dashboard</Button>
            </Link>
          </Container>
        </main>
        <Footer />
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await login(email, password, redirectTo);
      toast.success('Signed in successfully');
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Sign in failed';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex flex-1 items-center bg-background">
        <Container className="grid w-full items-center gap-12 py-12 md:grid-cols-2 md:py-20">
          <motion.div
            variants={staggerContainer}
            initial="hidden"
            animate="visible"
            className="hidden md:block"
          >
            <motion.div variants={fadeUp} custom={0}>
              <p className="ds-section-label">Account</p>
              <div className="ds-rule-accent mb-6" />
              <h1 className="ds-heading-xl mb-4">
                Sign in to
                <br />
                book &amp; manage
              </h1>
              <p className="ds-body max-w-sm">
                Access saved venues, booking history, and event details from one place.
              </p>
            </motion.div>
          </motion.div>

          <motion.div
            variants={staggerContainer}
            initial="hidden"
            animate="visible"
            className="mx-auto w-full max-w-md md:mx-0"
          >
            <motion.div variants={fadeUp} custom={0} className="mb-6 md:hidden">
              <h1 className="ds-heading-lg">Sign in</h1>
            </motion.div>

            <motion.form
              variants={fadeUp}
              custom={1}
              onSubmit={handleSubmit}
              className="space-y-4 border border-border bg-card p-6 md:p-8"
            >
              <div>
                <label htmlFor="email" className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.15em] text-subtle">
                  Email
                </label>
                <Input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div>
                <label htmlFor="password" className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.15em] text-subtle">
                  Password
                </label>
                <Input
                  id="password"
                  type="password"
                  required
                  autoComplete="current-password"
                  placeholder="Your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              <Button type="submit" size="lg" className="w-full" disabled={loading}>
                {loading ? 'Signing in…' : 'Sign in'}
              </Button>
            </motion.form>

            <motion.p variants={fadeUp} custom={2} className="mt-6 text-center text-sm text-muted-foreground">
              Don&apos;t have an account?{' '}
              <Link to="/register" className="ds-link-underline pb-0.5 font-medium text-foreground">
                Sign up
              </Link>
            </motion.p>
          </motion.div>
        </Container>
      </main>
      <Footer />
    </div>
  );
}
