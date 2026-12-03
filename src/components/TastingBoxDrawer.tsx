import { useEffect, useState } from 'react';
import {
  X,
  Plus,
  Minus,
  Trash2,
  Heart,
  CheckCircle2,
  LogIn,
  LogOut,
  Clock,
  Truck,
  Package,
  ArrowRight,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { FLAVOURS, type FlavourId } from '../data/flavours';
import type {
  OrderStatusUpdateRecord,
  TastingBoxItemRecord,
  TastingOrderRecord,
} from '../lib/firebase';
import {
  formatUpdateTime,
  getNextOrderStatus,
  normalizeOrderStatus,
  type OrderStatus,
} from '../lib/orderStatus';

interface TastingBoxDrawerProps {
  open: boolean;
  onClose: () => void;
  activeFlavourIdx: number;
  favoriteFlavourId: FlavourId;
  user: User | null;
  items: TastingBoxItemRecord[];
  orders: TastingOrderRecord[];
  statusUpdates: OrderStatusUpdateRecord[];
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSetFavorite: (flavourId: FlavourId) => Promise<void>;
  onAddFlavour: (idx: number) => Promise<void>;
  onUpdateItem: (itemId: string, scoopsCount: number, notes: string) => Promise<void>;
  onRemoveItem: (itemId: string) => Promise<void>;
  onSubmitOrder: (pickupNote: string) => Promise<void>;
  onAdvanceOrderStatus: (order: TastingOrderRecord, nextStatus: OrderStatus) => Promise<void>;
}

function StatusIcon({ status }: { status: OrderStatus }) {
  if (status === 'Delivered') return <CheckCircle2 size={13} />;
  if (status === 'Out for Delivery') return <Truck size={13} />;
  if (status === 'Preparing') return <Package size={13} />;
  return <Clock size={13} />;
}

export default function TastingBoxDrawer({
  open,
  onClose,
  activeFlavourIdx,
  favoriteFlavourId,
  user,
  items,
  orders,
  statusUpdates,
  onSignIn,
  onSignOut,
  onSetFavorite,
  onAddFlavour,
  onUpdateItem,
  onRemoveItem,
  onSubmitOrder,
  onAdvanceOrderStatus,
}: TastingBoxDrawerProps) {
  const [pickupNote, setPickupNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [orderNotice, setOrderNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeFlavour = FLAVOURS[activeFlavourIdx] || FLAVOURS[0];

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const totalScoops = items.reduce((acc, item) => acc + item.scoopsCount, 0);

  async function handleOrderSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (items.length === 0 || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    setOrderNotice(null);
    try {
      await onSubmitOrder(pickupNote.trim());
      setPickupNote('');
      setOrderNotice(
        user
          ? 'Your Tasting Box order and Preparing status update have been saved.'
          : 'Tasting Box order recorded for this session. Sign in with Google to sync status updates from your account.',
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit order.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAdvance(order: TastingOrderRecord, nextStatus: OrderStatus) {
    if (updatingOrderId) return;
    setUpdatingOrderId(order.id);
    setErrorMsg(null);
    try {
      await onAdvanceOrderStatus(order, nextStatus);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update order status.');
    } finally {
      setUpdatingOrderId(null);
    }
  }

  return (
    <div
      className="drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Gelato Lab Tasting Box"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        className="drawer-panel box-panel"
        style={{ '--bg': activeFlavour.bg, '--ink': activeFlavour.ink } as React.CSSProperties}
      >
        <header className="drawer-header">
          <div>
            <div className="drawer-kicker">CURATED TASTING BOX</div>
            <h2 className="drawer-title">Your Gelato Cups</h2>
            <p className="drawer-subtitle">
              {items.length} cup{items.length === 1 ? '' : 's'} · {totalScoops} scoop
              {totalScoops === 1 ? '' : 's'}
            </p>
          </div>
          <button
            type="button"
            className="drawer-close"
            aria-label="Close tasting box"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </header>

        <div className="box-account-bar">
          {user ? (
            <>
              <div className="box-user-info">
                <span className="box-user-name">{user.displayName || 'Gelato Member'}</span>
                <span className="box-user-email">{user.email}</span>
              </div>
              <button type="button" className="box-auth-btn" onClick={() => void onSignOut()}>
                <LogOut size={13} />
                Sign out
              </button>
            </>
          ) : (
            <>
              <span className="box-guest-copy">
                Sign in with Google to persist your Tasting Box &amp; order updates.
              </span>
              <button
                type="button"
                className="box-auth-btn is-primary"
                onClick={() => void onSignIn()}
              >
                <LogIn size={13} />
                Sign in
              </button>
            </>
          )}
        </div>

        <div className="box-scroll">
          <section className="box-section">
            <div className="box-section-head">
              <span>Quick Add Artisan Cups</span>
            </div>
            <div className="box-flavour-grid">
              {FLAVOURS.map((f, idx) => {
                const isFav = favoriteFlavourId === f.id;
                return (
                  <div
                    key={f.id}
                    className={`box-flavour-card ${idx === activeFlavourIdx ? 'is-current' : ''}`}
                  >
                    <button
                      type="button"
                      className="box-flavour-add"
                      onClick={() => {
                        setErrorMsg(null);
                        void onAddFlavour(idx).catch((err) =>
                          setErrorMsg(err instanceof Error ? err.message : 'Failed to add cup.'),
                        );
                      }}
                    >
                      <span className="box-swatch" style={{ backgroundColor: f.bg }} />
                      <span className="box-flavour-name">{f.label}</span>
                      <Plus size={14} />
                    </button>
                    {user && (
                      <button
                        type="button"
                        className={`box-fav-btn ${isFav ? 'is-fav' : ''}`}
                        aria-label={`Set ${f.label} as favourite`}
                        title="Favourite flavour"
                        onClick={() => void onSetFavorite(f.id)}
                      >
                        <Heart size={13} fill={isFav ? 'currentColor' : 'none'} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          <section className="box-section">
            <div className="box-section-head">
              <span>Selected Cups</span>
            </div>
            {items.length === 0 ? (
              <p className="box-empty-note">
                Your tasting box is empty. Add a ceramic cup above or click any flavour in the
                carousel.
              </p>
            ) : (
              <ul className="box-items-list">
                {items.map((item) => (
                  <li key={item.id} className="box-item-row">
                    <div className="box-item-top">
                      <strong>{item.flavourLabel}</strong>
                      <div className="box-stepper">
                        <button
                          type="button"
                          aria-label="Decrease scoops"
                          onClick={() =>
                            void onUpdateItem(
                              item.id,
                              Math.max(1, item.scoopsCount - 1),
                              item.notes,
                            )
                          }
                        >
                          <Minus size={12} />
                        </button>
                        <span>{item.scoopsCount} scoops</span>
                        <button
                          type="button"
                          aria-label="Increase scoops"
                          onClick={() =>
                            void onUpdateItem(
                              item.id,
                              Math.min(6, item.scoopsCount + 1),
                              item.notes,
                            )
                          }
                        >
                          <Plus size={12} />
                        </button>
                        <button
                          type="button"
                          className="box-remove-btn"
                          aria-label={`Remove ${item.flavourLabel}`}
                          onClick={() => void onRemoveItem(item.id)}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                    <input
                      type="text"
                      className="box-note-input"
                      value={item.notes}
                      maxLength={240}
                      placeholder="Optional serving note (e.g. extra waffle cone, no spoon)…"
                      onChange={(e) => void onUpdateItem(item.id, item.scoopsCount, e.target.value)}
                    />
                  </li>
                ))}
              </ul>
            )}
          </section>

          {items.length > 0 && (
            <form className="box-order-form" onSubmit={(e) => void handleOrderSubmit(e)}>
              <label className="box-order-label" htmlFor="pickupNoteInput">
                Pickup or Tasting Note
              </label>
              <input
                id="pickupNoteInput"
                type="text"
                className="box-note-input"
                maxLength={240}
                value={pickupNote}
                onChange={(e) => setPickupNote(e.target.value)}
                placeholder="e.g. Friday 18:00 studio pickup, insulated pack"
              />
              <button type="submit" disabled={submitting} className="box-submit-btn">
                {submitting
                  ? 'Saving Tasting Order…'
                  : `Submit Tasting Box (${items.length} cup${items.length === 1 ? '' : 's'})`}
              </button>
            </form>
          )}

          {orderNotice && (
            <div className="box-notice" role="status">
              <CheckCircle2 size={15} />
              <span>{orderNotice}</span>
            </div>
          )}

          {errorMsg && (
            <div className="drawer-error" role="alert">
              <span>{errorMsg}</span>
              <button type="button" onClick={() => setErrorMsg(null)} aria-label="Dismiss error">
                <X size={14} />
              </button>
            </div>
          )}

          <section
            className="box-section"
            aria-label="Recent Order Status Updates"
            data-testid="order-status-updates-section"
          >
            <div className="box-section-head">
              <span>Order Status Updates</span>
            </div>
            {statusUpdates.length === 0 ? (
              <p className="box-empty-note">
                {user
                  ? 'No order status updates recorded yet. Submit a Tasting Box order above to track Preparing, Out for Delivery, and Delivered milestones.'
                  : 'Submit an order above or sign in with Google to view live Preparing, Out for Delivery, and Delivered updates.'}
              </p>
            ) : (
              <ul className="box-updates-list">
                {statusUpdates.map((upd) => {
                  const status = normalizeOrderStatus(upd.status);
                  return (
                    <li
                      key={upd.id}
                      className="box-update-card"
                      data-status={status}
                    >
                      <div className="box-update-head">
                        <span className={`box-status-pill is-${status.toLowerCase().replace(/\s+/g, '-')}`}>
                          <StatusIcon status={status} />
                          <span>{status}</span>
                        </span>
                        <span className="box-update-time">{formatUpdateTime(upd.createdAt)}</span>
                      </div>
                      <p className="box-update-items">{upd.itemsSummary}</p>
                      {upd.note && <p className="box-update-note">{upd.note}</p>}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {orders.length > 0 && (
            <section className="box-section">
              <div className="box-section-head">
                <span>Recent Tasting Orders</span>
              </div>
              <ul className="box-orders-list">
                {orders.map((ord) => {
                  const currentStatus = normalizeOrderStatus(ord.status);
                  const nextStatus = getNextOrderStatus(ord.status);
                  const isBusy = updatingOrderId === ord.id;
                  return (
                    <li key={ord.id} className="box-order-card">
                      <div className="box-order-card-head">
                        <span>{ord.totalCups} cup(s)</span>
                        <span className="box-order-status">{currentStatus}</span>
                      </div>
                      <p className="box-order-summary">{ord.itemsSummary}</p>
                      {ord.pickupNote && <p className="box-order-pickup">{ord.pickupNote}</p>}
                      {nextStatus && (
                        <button
                          type="button"
                          disabled={isBusy}
                          className="box-advance-btn"
                          onClick={() => void handleAdvance(ord, nextStatus)}
                        >
                          <span>{isBusy ? 'Updating…' : `Mark ${nextStatus}`}</span>
                          <ArrowRight size={13} />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>
      </aside>
    </div>
  );
}
