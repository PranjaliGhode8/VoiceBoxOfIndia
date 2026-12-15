import test from "node:test";
import assert from "node:assert/strict";
import { deterministicSearchFallback } from "../app/lib/ai-search.ts";

const sampleStates = [
    { code: "27", name: "Maharashtra" },
    { code: "29", name: "Karnataka" },
];

const sampleDistricts = [
    { code: "490", name: "Pune", stateCode: "27" },
    { code: "555", name: "Bengaluru Urban", stateCode: "29" },
];

test("deterministicSearchFallback extracts type, category, state, and district", () => {
    const parsed = deterministicSearchFallback(
        "Show me water supply complaints in Pune Maharashtra",
        sampleStates,
        sampleDistricts
    );

    assert.equal(parsed.type, "COMPLAINT");
    assert.equal(parsed.category, "Water Supply");
    assert.equal(parsed.stateCode, "27");
    assert.equal(parsed.districtCode, "490");
    assert.equal(parsed.usedAi, false);
});
