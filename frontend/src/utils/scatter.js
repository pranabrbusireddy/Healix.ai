/**
 * Nine positions (in %), one per cell of a 3x3 grid in random order, so the
 * plus signs look scattered without clumping together.
 */
export function scatterPositions(random = Math.random) {
    const cells = Array.from({ length: 9 }, (_, i) => i);
    for (let i = cells.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [cells[i], cells[j]] = [cells[j], cells[i]];
    }
    return cells.map((cell) => ({
        left: (cell % 3) * 32 + 3 + random() * 24,
        top: Math.floor(cell / 3) * 31 + 6 + random() * 22,
    }));
}
