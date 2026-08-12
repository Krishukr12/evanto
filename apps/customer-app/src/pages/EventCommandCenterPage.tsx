import { Link, useParams } from 'react-router-dom';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Loader2,
  Mail,
  Phone,
  RefreshCw,
} from 'lucide-react';
import { StatusBadge } from '@venue-manager/ui';
import { Button } from '@/components/design-system';
import {
  completeEventTask,
  confirmPayment,
  createPaymentOrder,
  fetchEventCommandCenter,
  formatMoney,
  type EventCommandCenter,
} from '@/lib/customer';

type Tab = 'overview' | 'payments' | 'tasks' | 'booking';

export function EventCommandCenterPage() {
  const { id = '' } = useParams();
  const [tab, setTab] = useState<Tab>('overview');
  const [data, setData] = useState<EventCommandCenter | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);
  const [taskBusy, setTaskBusy] = useState<string | null>(null);

  const load = async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      setData(await fetchEventCommandCenter(id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load event');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [id]);

  const onCompleteTask = async (taskId: string) => {
    setTaskBusy(taskId);
    try {
      setData(await completeEventTask(id, taskId));
      toast.success('Task marked complete');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update task');
    } finally {
      setTaskBusy(null);
    }
  };

  const onPay = async () => {
    setPaying(true);
    try {
      const order = await createPaymentOrder(id);
      if (order.mockMode || !order.keyId) {
        await confirmPayment(order.payment.id);
        toast.success(`Payment of ${formatMoney(order.amount)} confirmed`);
        await load();
      } else {
        toast.error('Razorpay checkout is not wired in this build — use mock mode');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Payment failed');
    } finally {
      setPaying(false);
    }
  };

  if (loading) {
    return (
      <div className="ds-panel px-6 py-16 text-center text-sm text-muted-foreground">
        Preparing your Event Command Center…
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="space-y-4">
        <Link
          to="/app/events"
          className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          My events
        </Link>
        <div className="rounded-card border border-destructive/30 bg-destructive/5 px-6 py-12 text-center text-sm text-destructive">
          {error || 'Event not found'}
          <div className="mt-4">
            <Button variant="outline" onClick={() => void load()}>
              Retry
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const tabs: Array<{ id: Tab; label: string }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'payments', label: 'Payments' },
    { id: 'tasks', label: 'Tasks' },
    { id: 'booking', label: 'Booking' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            to="/app/events"
            className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            My events
          </Link>
          <h1 className="font-display text-3xl text-foreground md:text-4xl">{data.hero.eventName}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {data.hero.venueName} · {data.hero.daysRemaining} days remaining
          </p>
        </div>
        <Button variant="outline" onClick={() => void load()} className="gap-2">
          <RefreshCw className="h-4 w-4" />
          Refresh
        </Button>
      </div>

      <section className="ds-panel overflow-hidden">
        <div className="grid gap-0 md:grid-cols-5">
          <div className="relative aspect-[16/10] bg-muted md:col-span-2 md:aspect-auto md:min-h-[220px]">
            {data.hero.imageUrl ? (
              <img src={data.hero.imageUrl} alt="" className="h-full w-full object-cover" />
            ) : null}
          </div>
          <div className="flex flex-col justify-between gap-4 p-5 md:col-span-3 md:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={data.hero.bookingStatus} />
              <span className="text-xs text-muted-foreground">{data.hero.eventTypeLabel}</span>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                ['Guests', data.hero.guestCount],
                ['Days left', data.countdown.totalDays],
                ['Paid', `${data.stats.paymentProgress}%`],
                ['Tasks left', data.stats.pendingTasks],
              ].map(([label, value]) => (
                <div key={label} className="rounded-sm border border-border/70 bg-surface px-3 py-3">
                  <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                    {label}
                  </p>
                  <p className="mt-1 font-display text-2xl text-foreground">{value}</p>
                </div>
              ))}
            </div>
            <p className="text-sm text-muted-foreground">
              {new Date(data.hero.eventDate).toLocaleDateString('en-IN', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}{' '}
              · {data.hero.hallName} · {data.hero.packageName}
            </p>
          </div>
        </div>
      </section>

      <div className="flex flex-wrap gap-6 border-b border-border">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`relative pb-3 text-xs font-medium uppercase tracking-[0.12em] transition-colors duration-normal ${
              tab === t.id
                ? 'text-foreground after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-primary'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="ds-panel p-5">
            <h2 className="ds-panel-title">Timeline</h2>
            <ul className="mt-4 space-y-3">
              {data.timelinePreview.map((item) => (
                <li key={item.id} className="flex items-start justify-between gap-3 border-b border-border/70 pb-3 last:border-0">
                  <div>
                    <p className="text-sm font-medium text-foreground">{item.title}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {item.date} · {item.time}
                      {item.responsiblePerson ? ` · ${item.responsiblePerson}` : ''}
                    </p>
                  </div>
                  <StatusBadge status={item.status} />
                </li>
              ))}
            </ul>
          </section>

          <section className="ds-panel p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="ds-panel-title">Payments</h2>
              <button
                type="button"
                className="text-xs font-medium uppercase tracking-wider text-primary transition-colors hover:text-primary/80"
                onClick={() => setTab('payments')}
              >
                Details
              </button>
            </div>
            <p className="mt-4 font-display text-3xl text-foreground">
              {formatMoney(data.payments.paidAmount)}
              <span className="ml-2 text-base text-muted-foreground">
                / {formatMoney(data.payments.totalAmount)}
              </span>
            </p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${data.payments.paymentProgress}%` }}
              />
            </div>
            {data.payments.nextInstallment ? (
              <p className="mt-3 text-xs text-muted-foreground">
                Next: {data.payments.nextInstallment.label} ·{' '}
                {formatMoney(data.payments.nextInstallment.amount)} due{' '}
                {data.payments.nextInstallment.dueDate}
              </p>
            ) : (
              <p className="mt-3 text-xs text-muted-foreground">No pending installments</p>
            )}
            {data.payments.remainingBalance > 0 &&
            ['CONFIRMED', 'PARTIALLY_PAID'].includes(data.hero.bookingStatus) ? (
              <Button className="mt-4 gap-2" onClick={() => void onPay()} disabled={paying}>
                {paying ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />}
                Pay now
              </Button>
            ) : null}
          </section>

          <section className="ds-panel p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="ds-panel-title">Tasks</h2>
              <span className="text-xs text-muted-foreground">{data.taskCompletion}% done</span>
            </div>
            <ul className="mt-4 space-y-2">
              {data.tasks.slice(0, 4).map((task) => (
                <li key={task.id} className="flex items-center justify-between gap-3 text-sm">
                  <span className={task.status === 'COMPLETED' ? 'text-muted-foreground line-through' : ''}>
                    {task.title}
                  </span>
                  <StatusBadge status={task.status} />
                </li>
              ))}
            </ul>
          </section>

          <section className="ds-panel p-5">
            <h2 className="ds-panel-title">Support</h2>
            <p className="mt-3 text-sm font-medium text-foreground">{data.support.assignedManager}</p>
            <p className="mt-1 text-xs text-muted-foreground">{data.support.availability}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <a href={data.support.callUrl}>
                <Button variant="outline" className="gap-2">
                  <Phone className="h-3.5 w-3.5" />
                  Call
                </Button>
              </a>
              <a href={`mailto:${data.support.email}`}>
                <Button variant="outline" className="gap-2">
                  <Mail className="h-3.5 w-3.5" />
                  Email
                </Button>
              </a>
            </div>
          </section>
        </div>
      ) : null}

      {tab === 'payments' ? (
        <section className="ds-panel space-y-4 p-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="ds-panel-title">Payment schedule</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Remaining {formatMoney(data.payments.remainingBalance)}
              </p>
            </div>
            {data.payments.remainingBalance > 0 &&
            ['CONFIRMED', 'PARTIALLY_PAID'].includes(data.hero.bookingStatus) ? (
              <Button className="gap-2" onClick={() => void onPay()} disabled={paying}>
                {paying ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />}
                Pay installment
              </Button>
            ) : null}
          </div>
          <ul className="divide-y divide-border">
            {data.payments.installments.map((inst) => (
              <li key={inst.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <p className="font-medium text-foreground">{inst.label}</p>
                  <p className="text-xs text-muted-foreground">Due {inst.dueDate}</p>
                </div>
                <div className="text-right">
                  <p className="font-medium">{formatMoney(inst.amount)}</p>
                  <StatusBadge status={inst.status} />
                </div>
              </li>
            ))}
          </ul>
          {data.payments.history.length > 0 ? (
            <>
              <h3 className="ds-panel-title pt-2 text-base">History</h3>
              <ul className="divide-y divide-border">
                {data.payments.history.map((p) => (
                  <li key={p.id} className="flex justify-between gap-3 py-3 text-sm">
                    <div>
                      <p className="font-medium">{formatMoney(p.amount)}</p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(p.date).toLocaleString('en-IN')}
                        {p.transactionId ? ` · ${p.transactionId}` : ''}
                      </p>
                    </div>
                    <StatusBadge status={p.status} />
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </section>
      ) : null}

      {tab === 'tasks' ? (
        <section className="ds-panel p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="ds-panel-title">Checklist</h2>
            <span className="text-xs text-muted-foreground">{data.taskCompletion}% complete</span>
          </div>
          <ul className="space-y-3">
            {data.tasks.map((task) => (
              <li
                key={task.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-border bg-surface/60 px-4 py-3"
              >
                <div>
                  <p className="text-sm font-medium text-foreground">{task.title}</p>
                  <p className="text-xs text-muted-foreground">Due {task.dueDate}</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={task.status} />
                  {task.status !== 'COMPLETED' ? (
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-1.5"
                      disabled={taskBusy === task.id}
                      onClick={() => void onCompleteTask(task.id)}
                    >
                      {taskBusy === task.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      Done
                    </Button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {tab === 'booking' ? (
        <section className="ds-panel p-5">
          <h2 className="ds-panel-title">Booking details</h2>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2 text-sm">
            {[
              ['Booking #', data.booking.bookingId],
              ['Venue', data.booking.venueName],
              ['Hall', data.booking.hallName],
              ['Package', data.booking.packageName],
              ['Guests', data.booking.guestCapacity],
              ['City', data.booking.city || '—'],
              ['Address', data.booking.address || '—'],
              ['Subtotal', formatMoney(data.booking.subtotal)],
              ['Tax', formatMoney(data.booking.taxAmount)],
              ['Total', formatMoney(data.booking.totalAmount)],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="ds-stat-label">{label}</dt>
                <dd className="mt-1 text-foreground">{value}</dd>
              </div>
            ))}
          </dl>
          {data.booking.amenities.length > 0 ? (
            <div className="mt-6 border-t border-border pt-4">
              <p className="ds-stat-label">Amenities</p>
              <p className="mt-2 text-sm text-muted-foreground">{data.booking.amenities.join(' · ')}</p>
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
