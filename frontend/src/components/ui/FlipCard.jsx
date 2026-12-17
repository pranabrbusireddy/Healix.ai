import { useState } from 'react';
import { RotateCw } from 'lucide-react';

/** A card that flips when clicked to show more detail on the back. */
export default function FlipCard({ icon, title, description, more, className = '' }) {
    const Icon = icon;
    const [flipped, setFlipped] = useState(false);

    return (
        <button
            type="button"
            className={`hx-flip ${flipped ? 'hx-flipped' : ''} ${className}`}
            aria-pressed={flipped}
            onClick={() => setFlipped(!flipped)}
        >
            <span className="hx-flip-inner">
                <span className="hx-face hx-face-front" aria-hidden={flipped}>
                    <span className="hx-face-top">
                        <span className="hx-badge"><Icon size={22} /></span>
                        <RotateCw size={18} className="hx-flip-hint" aria-hidden="true" />
                    </span>
                    <strong>{title}</strong>
                    <span>{description}</span>
                </span>
                <span className="hx-face hx-face-back" aria-hidden={!flipped}>
                    <strong>{title}</strong>
                    <span>{more}</span>
                </span>
            </span>
        </button>
    );
}
