import { useEffect, useRef } from 'react';
import { X, Box, Sparkles, ShoppingBag } from 'lucide-react';
import { FLAVOURS } from '../data/flavours';

interface IngredientsModalProps {
  flavourIdx: number | null;
  onClose: () => void;
  onInspect3D: (idx: number) => void;
  onAddToBox: (idx: number) => void;
  onAskConcierge: (idx: number) => void;
}

export default function IngredientsModal({
  flavourIdx,
  onClose,
  onInspect3D,
  onAddToBox,
  onAskConcierge,
}: IngredientsModalProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const isOpen = flavourIdx !== null;
  const flavour = isOpen ? FLAVOURS[flavourIdx] : FLAVOURS[0];

  useEffect(() => {
    if (!isOpen) return;
    closeBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  return (
    <div
      className="modal-backdrop"
      id="ingredientsModal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modalFlavourTitle"
      hidden={!isOpen}
      style={
        isOpen
          ? ({ '--bg': flavour.bg, '--ink': flavour.ink } as React.CSSProperties)
          : undefined
      }
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <div className="modal-kicker">INGREDIENTS &amp; ALLERGENS</div>
            <h2 className="modal-title" id="modalFlavourTitle">
              {flavour.label}
            </h2>
            <p className="modal-cup-meta">{flavour.cupMaterialLabel}</p>
          </div>
          <button
            ref={closeBtnRef}
            className="modal-close"
            id="modalClose"
            type="button"
            aria-label="Close ingredients and allergens"
            onClick={onClose}
          >
            <X size={18} strokeWidth={2} />
          </button>
        </div>

        <ul className="ingredients-list" id="ingredientsList">
          {flavour.ingredients.map((entry) => (
            <li key={entry.group} className="ingredients-item">
              <span className="ingredients-group">{entry.group}</span>
              <span className="ingredients-detail">{entry.items}</span>
            </li>
          ))}
        </ul>

        <div className="allergens-block">
          <div className="allergens-label">CONTAINS ALLERGENS</div>
          <div className="allergens-tags" id="allergensTags">
            {flavour.allergens.map((allergen) => (
              <span key={allergen} className="allergen-tag">
                {allergen}
              </span>
            ))}
          </div>
          <p className="allergens-note" id="allergensNote">
            {flavour.note}
          </p>
        </div>

        <div className="modal-actions">
          <button
            type="button"
            className="modal-action-btn is-primary"
            onClick={() => {
              if (flavourIdx !== null) {
                onAddToBox(flavourIdx);
                onClose();
              }
            }}
          >
            <ShoppingBag size={14} />
            Add to Tasting Box
          </button>
          <button
            type="button"
            className="modal-action-btn"
            onClick={() => {
              if (flavourIdx !== null) {
                onClose();
                onInspect3D(flavourIdx);
              }
            }}
          >
            <Box size={14} />
            Inspect in 3D
          </button>
          <button
            type="button"
            className="modal-action-btn"
            onClick={() => {
              if (flavourIdx !== null) {
                onClose();
                onAskConcierge(flavourIdx);
              }
            }}
          >
            <Sparkles size={14} />
            Ask Lorenzo
          </button>
        </div>
      </div>
    </div>
  );
}
