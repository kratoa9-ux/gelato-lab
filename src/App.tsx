import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Box, Disc, MessageSquare, ShoppingBag, X, LogIn, LogOut } from 'lucide-react';
import { FLAVOURS, type FlavourId } from './data/flavours';
import {
  addTastingBoxItem,
  advanceTastingOrderStatus,
  auth,
  deleteTastingBoxItem,
  signInWithGoogle,
  signOutUser,
  submitTastingOrder,
  subscribeConciergeMessages,
  subscribeOrderStatusUpdates,
  subscribeTastingBox,
  subscribeTastingOrders,
  syncUserProfile,
  testConnection,
  updateFavoriteFlavour,
  updateTastingBoxItem,
  type ConciergeMessageRecord,
  type OrderStatusUpdateRecord,
  type TastingBoxItemRecord,
  type TastingOrderRecord,
} from './lib/firebase';
import { getStatusDefaultNote, type OrderStatus } from './lib/orderStatus';
import ErrorBoundary from './components/ErrorBoundary';
import HeroCarousel from './components/HeroCarousel';
import GelatoStudio3D from './components/GelatoStudio3D';
import IngredientsModal from './components/IngredientsModal';
import ConciergeDrawer from './components/ConciergeDrawer';
import TastingBoxDrawer from './components/TastingBoxDrawer';

type StudioView = 'hero' | '3d';

function getInitialView(): StudioView {
  if (typeof window === 'undefined') return 'hero';
  const params = new URLSearchParams(window.location.search);
  return params.get('view') === '3d' ? '3d' : 'hero';
}

export default function App() {
  const [view, setView] = useState<StudioView>(getInitialView);
  const [activeIdx, setActiveIdx] = useState(0);
  const [ingredientsIdx, setIngredientsIdx] = useState<number | null>(null);
  const [conciergeOpen, setConciergeOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('view') === 'concierge';
  });
  const [boxOpen, setBoxOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('view') === 'box';
  });
  const [menuOpen, setMenuOpen] = useState(false);
  const [conciergePrompt, setConciergePrompt] = useState<string | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [favoriteFlavourId, setFavoriteFlavourId] = useState<FlavourId>('berry-rose');
  const [cloudBoxItems, setCloudBoxItems] = useState<TastingBoxItemRecord[]>([]);
  const [cloudOrders, setCloudOrders] = useState<TastingOrderRecord[]>([]);
  const [cloudStatusUpdates, setCloudStatusUpdates] = useState<OrderStatusUpdateRecord[]>([]);
  const [cloudMessages, setCloudMessages] = useState<ConciergeMessageRecord[]>([]);

  const [guestBoxItems, setGuestBoxItems] = useState<TastingBoxItemRecord[]>([]);
  const [guestOrders, setGuestOrders] = useState<TastingOrderRecord[]>([]);
  const [guestStatusUpdates, setGuestStatusUpdates] = useState<OrderStatusUpdateRecord[]>([]);

  useEffect(() => {
    void testConnection();
  }, []);

  useEffect(() => {
    let unsubBox: (() => void) | null = null;
    let unsubOrders: (() => void) | null = null;
    let unsubUpdates: (() => void) | null = null;
    let unsubChat: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (nextUser) => {
      unsubBox?.();
      unsubOrders?.();
      unsubUpdates?.();
      unsubChat?.();
      setUser(nextUser);

      if (!nextUser) {
        setCloudBoxItems([]);
        setCloudOrders([]);
        setCloudStatusUpdates([]);
        setCloudMessages([]);
        return;
      }

      try {
        await syncUserProfile(nextUser, FLAVOURS[activeIdx]?.id || 'berry-rose');
      } catch (err) {
        console.error('Failed to sync profile:', err);
      }

      unsubBox = subscribeTastingBox(nextUser.uid, setCloudBoxItems, (err) =>
        console.error('Box subscription error:', err),
      );
      unsubOrders = subscribeTastingOrders(nextUser.uid, setCloudOrders, (err) =>
        console.error('Orders subscription error:', err),
      );
      unsubUpdates = subscribeOrderStatusUpdates(nextUser.uid, setCloudStatusUpdates, (err) =>
        console.error('Order status updates subscription error:', err),
      );
      unsubChat = subscribeConciergeMessages(nextUser.uid, setCloudMessages, (err) =>
        console.error('Chat subscription error:', err),
      );
    });

    return () => {
      unsubAuth();
      unsubBox?.();
      unsubOrders?.();
      unsubUpdates?.();
      unsubChat?.();
    };
  }, []);

  const activeItems = user ? cloudBoxItems : guestBoxItems;
  const activeOrders = user ? cloudOrders : guestOrders;
  const activeStatusUpdates = user ? cloudStatusUpdates : guestStatusUpdates;
  const activeFlavour = FLAVOURS[activeIdx] || FLAVOURS[0];

  const handleSignIn = useCallback(async () => {
    await signInWithGoogle();
  }, []);

  const handleSignOut = useCallback(async () => {
    await signOutUser();
  }, []);

  const handleAddFlavourToBox = useCallback(
    async (idx: number) => {
      const f = FLAVOURS[idx] || FLAVOURS[0];
      const existing = activeItems.find((item) => item.flavourId === f.id);
      if (existing) {
        const nextCount = Math.min(6, existing.scoopsCount + 1);
        if (user) {
          await updateTastingBoxItem(user.uid, existing.id, nextCount, existing.notes);
        } else {
          setGuestBoxItems((prev) =>
            prev.map((it) => (it.id === existing.id ? { ...it, scoopsCount: nextCount } : it)),
          );
        }
      } else {
        const newId = `cup-${f.id}-${Date.now()}`;
        if (user) {
          await addTastingBoxItem(user.uid, {
            id: newId,
            flavourId: f.id,
            flavourLabel: f.label,
            scoopsCount: 3,
            notes: '',
          });
        } else {
          setGuestBoxItems((prev) => [
            {
              id: newId,
              userId: 'guest',
              flavourId: f.id,
              flavourLabel: f.label,
              scoopsCount: 3,
              notes: '',
            },
            ...prev,
          ]);
        }
      }
      setBoxOpen(true);
    },
    [activeItems, user],
  );

  const handleUpdateBoxItem = useCallback(
    async (itemId: string, scoopsCount: number, notes: string) => {
      if (user) {
        await updateTastingBoxItem(user.uid, itemId, scoopsCount, notes);
      } else {
        setGuestBoxItems((prev) =>
          prev.map((it) => (it.id === itemId ? { ...it, scoopsCount, notes } : it)),
        );
      }
    },
    [user],
  );

  const handleRemoveBoxItem = useCallback(
    async (itemId: string) => {
      if (user) {
        await deleteTastingBoxItem(user.uid, itemId);
      } else {
        setGuestBoxItems((prev) => prev.filter((it) => it.id !== itemId));
      }
    },
    [user],
  );

  const handleSubmitOrder = useCallback(
    async (pickupNote: string) => {
      if (activeItems.length === 0) return;
      const summary = activeItems
        .map((it) => `${it.flavourLabel} (${it.scoopsCount} scoops)`)
        .join(', ');
      const orderId = `ord-${Date.now()}`;

      if (user) {
        await submitTastingOrder(user.uid, {
          id: orderId,
          itemsSummary: summary,
          totalCups: activeItems.length,
          pickupNote,
        });
        await Promise.all(activeItems.map((it) => deleteTastingBoxItem(user.uid, it.id)));
      } else {
        const now = Date.now();
        setGuestOrders((prev) => [
          {
            id: orderId,
            userId: 'guest',
            itemsSummary: summary,
            totalCups: activeItems.length,
            pickupNote,
            status: 'Preparing',
            createdAt: now,
            updatedAt: now,
          },
          ...prev,
        ]);
        setGuestStatusUpdates((prev) => [
          {
            id: `upd-${orderId}-prep`,
            userId: 'guest',
            orderId,
            itemsSummary: summary,
            status: 'Preparing',
            note: getStatusDefaultNote('Preparing', pickupNote),
            createdAt: now,
          },
          ...prev,
        ]);
        setGuestBoxItems([]);
      }
    },
    [activeItems, user],
  );

  const handleAdvanceOrderStatus = useCallback(
    async (order: TastingOrderRecord, nextStatus: OrderStatus) => {
      if (user) {
        await advanceTastingOrderStatus(user.uid, order, nextStatus);
      } else {
        const now = Date.now();
        setGuestOrders((prev) =>
          prev.map((o) =>
            o.id === order.id ? { ...o, status: nextStatus, updatedAt: now } : o,
          ),
        );
        setGuestStatusUpdates((prev) => [
          {
            id: `upd-${order.id}-${now}`,
            userId: 'guest',
            orderId: order.id,
            itemsSummary: order.itemsSummary,
            status: nextStatus,
            note: getStatusDefaultNote(nextStatus, order.pickupNote),
            createdAt: now,
          },
          ...prev,
        ]);
      }
    },
    [user],
  );

  const handleSetFavorite = useCallback(
    async (flavourId: FlavourId) => {
      setFavoriteFlavourId(flavourId);
      if (user) {
        await updateFavoriteFlavour(user.uid, flavourId);
      }
    },
    [user],
  );

  const carouselPaused = ingredientsIdx !== null || conciergeOpen || boxOpen || menuOpen;

  return (
    <ErrorBoundary>
      {view === 'hero' ? (
        <HeroCarousel
          activeIdx={activeIdx}
          paused={carouselPaused}
          boxCount={activeItems.length}
          onActiveFlavourChange={setActiveIdx}
          onOpenIngredients={(idx) => setIngredientsIdx(idx)}
          onOpenMenu={() => setMenuOpen(true)}
          onOpenBox={() => setBoxOpen(true)}
        />
      ) : (
        <>
          <GelatoStudio3D
            activeIdx={activeIdx}
            onSelectFlavour={(idx) => setActiveIdx(idx)}
            onInspectIngredients={(idx) => setIngredientsIdx(idx)}
            onBackToCarousel={() => setView('hero')}
          />
          <button
            type="button"
            className="studio-fab studio-fab-concierge"
            onClick={() => setConciergeOpen(true)}
            aria-label="Open Maestro Lorenzo Concierge"
            style={{ '--ink': activeFlavour.ink, '--bg': activeFlavour.bg } as React.CSSProperties}
          >
            <MessageSquare size={16} />
            <span>Concierge</span>
          </button>
          <button
            type="button"
            className="studio-fab studio-fab-box"
            onClick={() => setBoxOpen(true)}
            aria-label="Open Tasting Box"
            style={{ '--ink': activeFlavour.ink, '--bg': activeFlavour.bg } as React.CSSProperties}
          >
            <ShoppingBag size={16} />
            <span>Box ({activeItems.length})</span>
          </button>
        </>
      )}

      {menuOpen && (
        <div
          className="drawer-backdrop is-left"
          role="dialog"
          aria-modal="true"
          aria-label="Gelato Lab Navigation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMenuOpen(false);
          }}
        >
          <nav
            className="drawer-panel menu-panel"
            style={{ '--bg': activeFlavour.bg, '--ink': activeFlavour.ink } as React.CSSProperties}
          >
            <header className="drawer-header">
              <div>
                <div className="drawer-kicker">ARTISAN STUDIO</div>
                <h2 className="drawer-title">Gelato Lab</h2>
              </div>
              <button
                type="button"
                className="drawer-close"
                aria-label="Close navigation menu"
                onClick={() => setMenuOpen(false)}
              >
                <X size={18} />
              </button>
            </header>

            <div className="menu-links">
              <button
                type="button"
                className={`menu-link ${view === 'hero' ? 'is-active' : ''}`}
                onClick={() => {
                  setView('hero');
                  setMenuOpen(false);
                }}
              >
                <Disc size={18} />
                <div>
                  <strong>Flavour Carousel</strong>
                  <span>Top-down marble lazy-susan</span>
                </div>
              </button>

              <button
                type="button"
                className={`menu-link ${view === '3d' ? 'is-active' : ''}`}
                onClick={() => {
                  setView('3d');
                  setMenuOpen(false);
                }}
              >
                <Box size={18} />
                <div>
                  <strong>3D Gelato Studio</strong>
                  <span>Interactive turntable &amp; scoop layers</span>
                </div>
              </button>

              <button
                type="button"
                className="menu-link"
                onClick={() => {
                  setMenuOpen(false);
                  setConciergeOpen(true);
                }}
              >
                <MessageSquare size={18} />
                <div>
                  <strong>Maestro Lorenzo Concierge</strong>
                  <span>Gemini chat, Search &amp; Nearby Maps</span>
                </div>
              </button>

              <button
                type="button"
                className="menu-link"
                onClick={() => {
                  setMenuOpen(false);
                  setBoxOpen(true);
                }}
              >
                <ShoppingBag size={18} />
                <div>
                  <strong>Tasting Box &amp; Orders</strong>
                  <span>{activeItems.length} cup(s) curated</span>
                </div>
              </button>
            </div>

            <div className="menu-footer">
              {user ? (
                <button
                  type="button"
                  className="box-auth-btn w-full justify-center"
                  onClick={() => void handleSignOut()}
                >
                  <LogOut size={14} />
                  Sign out ({user.displayName || user.email})
                </button>
              ) : (
                <button
                  type="button"
                  className="box-auth-btn is-primary w-full justify-center"
                  onClick={() => void handleSignIn()}
                >
                  <LogIn size={14} />
                  Sign in with Google
                </button>
              )}
            </div>
          </nav>
        </div>
      )}

      <IngredientsModal
        flavourIdx={ingredientsIdx}
        onClose={() => setIngredientsIdx(null)}
        onInspect3D={(idx) => {
          setActiveIdx(idx);
          setView('3d');
        }}
        onAddToBox={(idx) => void handleAddFlavourToBox(idx)}
        onAskConcierge={(idx) => {
          const f = FLAVOURS[idx] || FLAVOURS[0];
          setConciergePrompt(`Tell me about the texture, provenance, and pairings for ${f.label}.`);
          setConciergeOpen(true);
        }}
      />

      <ConciergeDrawer
        open={conciergeOpen}
        onClose={() => setConciergeOpen(false)}
        activeFlavourIdx={activeIdx}
        user={user}
        syncedMessages={cloudMessages}
        initialPrompt={conciergePrompt}
        onClearInitialPrompt={() => setConciergePrompt(null)}
        onSignIn={handleSignIn}
      />

      <TastingBoxDrawer
        open={boxOpen}
        onClose={() => setBoxOpen(false)}
        activeFlavourIdx={activeIdx}
        favoriteFlavourId={favoriteFlavourId}
        user={user}
        items={activeItems}
        orders={activeOrders}
        statusUpdates={activeStatusUpdates}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onSetFavorite={handleSetFavorite}
        onAddFlavour={handleAddFlavourToBox}
        onUpdateItem={handleUpdateBoxItem}
        onRemoveItem={handleRemoveBoxItem}
        onSubmitOrder={handleSubmitOrder}
        onAdvanceOrderStatus={handleAdvanceOrderStatus}
      />
    </ErrorBoundary>
  );
}
