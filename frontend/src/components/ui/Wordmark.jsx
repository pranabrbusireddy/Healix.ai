/** Healix.ai text logo. Inherits its size and colour from the parent. */
export default function Wordmark({ accent, className = '' }) {
    return (
        <span className={className} style={{ fontWeight: 700, letterSpacing: '-0.03em', whiteSpace: 'nowrap' }}>
            Healix<span style={{ color: accent }}>.ai</span>
        </span>
    );
}
