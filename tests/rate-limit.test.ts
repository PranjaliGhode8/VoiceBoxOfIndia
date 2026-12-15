import test from "node:test";
import assert from "node:assert/strict";
import { checkRateLimit } from "../app/lib/rate-limit.ts";

test("checkRateLimit allows requests up to limit and blocks excess", () => {
    const key = `test-scope:${Date.now()}`;
    const first = checkRateLimit(key, 2, 60_000);
    const second = checkRateLimit(key, 2, 60_000);
    const third = checkRateLimit(key, 2, 60_000);

    assert.equal(first.allowed, true);
    assert.equal(first.remaining, 1);
    assert.equal(second.allowed, true);
    assert.equal(second.remaining, 0);
    assert.equal(third.allowed, false);
    assert.ok(third.retryAfterSeconds >= 1);
});
