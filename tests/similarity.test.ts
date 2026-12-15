import test from "node:test";
import assert from "node:assert/strict";

// Pure math & lexical helpers mirrored from app/lib/similarity.ts to test without Prisma import
function cosineSimilarity(a: number[], b: number[]): number {
    if (a.length === 0 || a.length !== b.length) return 0;
    let dot = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < a.length; i++) {
        dot += a[i] * b[i];
        normA += a[i] * a[i];
        normB += b[i] * b[i];
    }
    const denom = Math.sqrt(normA) * Math.sqrt(normB);
    return denom === 0 ? 0 : dot / denom;
}

function jaccardTokenSimilarity(a: string, b: string): number {
    const toSet = (s: string) =>
        new Set(
            s
                .toLowerCase()
                .replace(/[^a-z0-9\s]/g, " ")
                .split(/\s+/)
                .filter((w) => w.length >= 3)
        );
    const setA = toSet(a);
    const setB = toSet(b);
    if (setA.size === 0 || setB.size === 0) return 0;
    let intersection = 0;
    for (const token of setA) {
        if (setB.has(token)) intersection++;
    }
    return intersection / (setA.size + setB.size - intersection);
}

test("cosineSimilarity handles identical, orthogonal, and mismatched vectors", () => {
    assert.equal(cosineSimilarity([1, 0, 0], [1, 0, 0]), 1);
    assert.equal(cosineSimilarity([1, 0], [0, 1]), 0);
    assert.equal(cosineSimilarity([1, 0], [1]), 0);
});

test("jaccardTokenSimilarity scores overlapping civic reports higher", () => {
    const high = jaccardTokenSimilarity(
        "Broken streetlight near station road",
        "Streetlight broken on station road"
    );
    const low = jaccardTokenSimilarity(
        "Broken streetlight near station road",
        "Garbage collection delayed in Ward 4"
    );
    assert.ok(high > low);
    assert.ok(high > 0.5);
});
