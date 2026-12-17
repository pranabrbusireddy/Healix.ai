/**
 * Ambient plus signs behind the page. Positions are owned by the parent so a
 * click anywhere can rearrange them.
 */
const PLUSES = [
    { size: 64, tone: 'marigold', duration: 11 },
    { size: 30, tone: 'teal', duration: 8 },
    { size: 46, tone: 'coral', duration: 13 },
    { size: 26, tone: 'marigold', duration: 9 },
    { size: 78, tone: 'teal', duration: 15 },
    { size: 34, tone: 'coral', duration: 10 },
    { size: 52, tone: 'teal', duration: 12 },
    { size: 24, tone: 'coral', duration: 7 },
    { size: 40, tone: 'marigold', duration: 14 },
];

export default function FloatingPluses({ positions, turns }) {
    return (
        <div className="hx-pluses" aria-hidden="true">
            {PLUSES.map((plus, i) => (
                <div
                    key={i}
                    className={`hx-plus hx-plus-${plus.tone}`}
                    style={{
                        left: `${positions[i].left}%`,
                        top: `${positions[i].top}%`,
                        width: plus.size,
                        height: plus.size,
                        transform: `rotate(${turns * (i % 2 ? -90 : 90)}deg)`,
                        transitionDelay: `${i * 35}ms`,
                    }}
                >
                    <svg viewBox="0 0 24 24" style={{ animationDuration: `${plus.duration}s`, animationDelay: `-${i * 1.7}s` }}>
                        <path d="M9 3.5A1.5 1.5 0 0 1 10.500 2h3A1.500 1.500 0 0 1 15 3.500V9h5.500A1.500 1.500 0 0 1 22 10.500v3a1.500 1.500 0 0 1-1.500 1.500H15v5.500a1.500 1.500 0 0 1-1.500 1.500h-3A1.500 1.500 0 0 1 9 20.500V15H3.500A1.500 1.500 0 0 1 2 13.500v-3A1.500 1.500 0 0 1 3.500 9H9z" />
                    </svg>
                </div>
            ))}
        </div>
    );
}
