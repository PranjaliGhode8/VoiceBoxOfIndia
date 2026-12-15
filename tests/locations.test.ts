import test from "node:test";
import assert from "node:assert/strict";
import { validateAndNormalizeLocation } from "../app/lib/locations.ts";

test("validates a valid state and district and returns canonical names", async () => {
    const res = await validateAndNormalizeLocation({
        stateCode: "27", // Maharashtra
        districtCode: "466", // Ahilyanagar
        settlementType: null,
        subdistrictCode: null,
        localBodyCode: null,
        villageCode: null,
    });

    assert.equal(res.ok, true);
    if (res.ok) {
        assert.equal(res.data.stateName, "Maharashtra");
        assert.equal(res.data.districtName, "Ahilyanagar");
    }
});

test("rejects a district that does not belong to the selected state", async () => {
    const res = await validateAndNormalizeLocation({
        stateCode: "27", // Maharashtra
        districtCode: "501", // Adilabad (Telangana)
        settlementType: null,
        subdistrictCode: null,
        localBodyCode: null,
        villageCode: null,
    });

    assert.equal(res.ok, false);
});

test("validates Maharashtra urban local body and trims trailing spaces", async () => {
    const res = await validateAndNormalizeLocation({
        stateCode: "27",
        districtCode: "466",
        settlementType: "URBAN",
        subdistrictCode: null,
        localBodyCode: "277285  ",
        villageCode: null,
    });

    assert.equal(res.ok, true);
    if (res.ok) {
        assert.equal(res.data.localBodyCode, "277285");
        assert.equal(res.data.localBodyName, "Ahmednagar (Cb)");
        assert.equal(res.data.villageCode, null);
    }
});

test("rejects a forged local body code for an uncovered district", async () => {
    const res = await validateAndNormalizeLocation({
        stateCode: "36", // Telangana
        districtCode: "501", // Adilabad
        settlementType: "URBAN",
        subdistrictCode: null,
        localBodyCode: "999999",
        villageCode: null,
    });

    assert.equal(res.ok, false);
});
