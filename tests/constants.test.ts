import test from "node:test";
import assert from "node:assert/strict";
import {
    DESCRIPTION_MAX_LENGTH,
    DESCRIPTION_MIN_LENGTH,
    POST_CATEGORIES,
    POST_TYPES,
    REPORT_REASONS,
    TITLE_MAX_LENGTH,
    TITLE_MIN_LENGTH,
} from "../app/lib/constants.ts";

test("POST_TYPES contains all four citizen contribution types", () => {
    const values = POST_TYPES.map((t) => t.value);
    assert.deepEqual(values, [
        "COMPLAINT",
        "SUGGESTION",
        "APPRECIATION",
        "PUBLIC_CONCERN",
    ]);
});

test("POST_CATEGORIES contains all 10 expected civic categories", () => {
    assert.equal(POST_CATEGORIES.length, 10);
    assert.ok(POST_CATEGORIES.includes("Roads and Infrastructure"));
    assert.ok(POST_CATEGORIES.includes("Water Supply"));
    assert.ok(POST_CATEGORIES.includes("Other"));
});

test("length bounds and report reasons are valid", () => {
    assert.ok(TITLE_MIN_LENGTH < TITLE_MAX_LENGTH);
    assert.ok(DESCRIPTION_MIN_LENGTH < DESCRIPTION_MAX_LENGTH);
    assert.ok(REPORT_REASONS.length >= 4);
});
