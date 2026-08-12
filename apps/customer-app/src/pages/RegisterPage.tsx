import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { Container, Button, Input } from '@/components/design-system';
import { useAuth, ApiError } from '@/lib/auth';
import { fadeUp, staggerContainer } from '@/lib/motion';

export function RegisterPage() {
  const { register, user, isLoading } = useAuth();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isLoading && user) {
    return <Navigate to="/app/events" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await register({
        email,
        password,
        firstName,
        lastName,
        phone: phone.replace(/\D/g, '').slice(-10),
      });
      toast.success('Account created');
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Registration failed';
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
                Create your
                <br />
                booking account
              </h1>
              <p className="ds-body max-w-sm">
                Save venues, manage events, and track bookings from your customer dashboard.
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
              <h1 className="ds-heading-lg">Sign up</h1>
            </motion.div>

            <motion.form
              variants={fadeUp}
              custom={1}
              onSubmit={handleSubmit}
              className="space-y-4 border border-border bg-card p-6 md:p-8"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="firstName"
                    className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.15em] text-subtle"
                  >
                    First name
                  </label>
                  <Input
                    id="firstName"
                    required
                    minLength={2}
                    autoComplete="given-name"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                  />
                </div>
                <div>
                  <label
                    htmlFor="lastName"
                    className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.15em] text-subtle"
                  >
                    Last name
                  </label>
                  <Input
                    id="lastName"
                    required
                    autoComplete="family-name"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="email"
                  className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.15em] text-subtle"
                >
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
                <label
                  htmlFor="phone"
                  className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.15em] text-subtle"
                >
                  Phone
                </label>
                <Input
                  id="phone"
                  type="tel"
                  required
                  autoComplete="tel"
                  placeholder="10-digit mobile"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="mb-1.5 block text-[10px] font-medium uppercase tracking-[0.15em] text-subtle"
                >
                  Password
                </label>
                <Input
                  id="password"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="Min 8 chars, 1 uppercase, 1 number"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              <Button type="submit" size="lg" className="w-full" disabled={loading}>
                {loading ? 'Creating account…' : 'Create account'}
              </Button>
            </motion.form>

            <motion.p
              variants={fadeUp}
              custom={2}
              className="mt-6 text-center text-sm text-muted-foreground"
            >
              Already have an account?{' '}
              <Link to="/login" className="ds-link-underline pb-0.5 font-medium text-foreground">
                Sign in
              </Link>
            </motion.p>
          </motion.div>
        </Container>
      </main>
      <Footer />
    </div>
  );
}
