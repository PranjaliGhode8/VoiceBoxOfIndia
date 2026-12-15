import { readFile } from "fs/promises";
import path from "path";
import type { SettlementTypeValue } from "./constants";

type StateRecord = {
    code: string;
    name: string;
};

type DistrictRecord = {
    code: string;
    name: string;
    stateCode: string;
};

type SubdistrictRecord = {
    code: string;
    name: string;
    districtCode: string;
};

type LocalBodyRecord = {
    districtcode: string;
    subdistrictcode: string;
    villagecode: string;
    localbodynameenglish: string;
    localbodytype: string;
};

const URBAN_TYPES = new Set(["M", "C", "N", "B"]);
const RURAL_TYPE = "G";

let statesCache: StateRecord[] | null = null;
let districtsCache: DistrictRecord[] | null = null;
let subdistrictsCache: SubdistrictRecord[] | null = null;
let maharashtraLocalBodiesCache: LocalBodyRecord[] | null = null;

async function loadDataJson<T>(...segments: string[]): Promise<T> {
    const filePath = path.join(process.cwd(), "data", ...segments);
    const content = await readFile(filePath, "utf-8");
    return JSON.parse(content) as T;
}

export async function getStates(): Promise<StateRecord[]> {
    if (!statesCache) {
        statesCache = await loadDataJson<StateRecord[]>(
            "india-source",
            "data",
            "generated",
            "states.json"
        );
    }
    return statesCache;
}

export async function getDistricts(): Promise<DistrictRecord[]> {
    if (!districtsCache) {
        districtsCache = await loadDataJson<DistrictRecord[]>(
            "india-source",
            "data",
            "generated",
            "districts.json"
        );
    }
    return districtsCache;
}

export async function getSubdistricts(): Promise<SubdistrictRecord[]> {
    if (!subdistrictsCache) {
        subdistrictsCache = await loadDataJson<SubdistrictRecord[]>(
            "india-source",
            "data",
            "generated",
            "subdistricts.json"
        );
    }
    return subdistrictsCache;
}

export async function getMaharashtraLocalBodies(): Promise<LocalBodyRecord[]> {
    if (!maharashtraLocalBodiesCache) {
        maharashtraLocalBodiesCache = await loadDataJson<LocalBodyRecord[]>(
            "india",
            "maharashtra",
            "local-bodies.json"
        );
    }
    return maharashtraLocalBodiesCache;
}

export type LocationInput = {
    stateCode: string;
    districtCode: string;
    settlementType: SettlementTypeValue | null;
    subdistrictCode: string | null;
    localBodyCode: string | null;
    villageCode: string | null;
};

export type ValidatedLocation = {
    stateCode: string;
    stateName: string;
    districtCode: string;
    districtName: string;
    settlementType: SettlementTypeValue | null;
    subdistrictCode: string | null;
    subdistrictName: string | null;
    localBodyCode: string | null;
    localBodyName: string | null;
    villageCode: string | null;
};

export async function validateAndNormalizeLocation(
    input: LocationInput
): Promise<
    | { ok: true; data: ValidatedLocation }
    | { ok: false; message: string }
> {
    const [states, districts, subdistricts, localBodies] = await Promise.all([
        getStates(),
        getDistricts(),
        getSubdistricts(),
        getMaharashtraLocalBodies(),
    ]);

    const state = states.find((item) => item.code === input.stateCode);
    if (!state) {
        return { ok: false, message: "Invalid state selection." };
    }

    const district = districts.find(
        (item) =>
            item.code === input.districtCode &&
            item.stateCode === state.code
    );
    if (!district) {
        return {
            ok: false,
            message: "Invalid district selection for the chosen state.",
        };
    }

    let subdistrictName: string | null = null;
    if (input.subdistrictCode) {
        const subdistrict = subdistricts.find(
            (item) =>
                item.code === input.subdistrictCode &&
                item.districtCode === district.code
        );
        if (!subdistrict) {
            return {
                ok: false,
                message: "Invalid taluka/subdistrict for the chosen district.",
            };
        }
        subdistrictName = subdistrict.name;
    }

    let localBodyCode: string | null = null;
    let localBodyName: string | null = null;
    let villageCode: string | null = null;

    const requestedBodyCode = input.localBodyCode ?? input.villageCode;
    if (requestedBodyCode) {
        if (!input.settlementType) {
            return {
                ok: false,
                message:
                    "Settlement type (Urban or Rural) is required when selecting a local body.",
            };
        }

        const trimmedCode = requestedBodyCode.trim();
        const matchingBody = localBodies.find((item) => {
            if (item.districtcode.trim() !== district.code) return false;
            if (item.villagecode.trim() !== trimmedCode) return false;

            if (input.settlementType === "URBAN") {
                return URBAN_TYPES.has(item.localbodytype);
            }

            if (input.settlementType === "RURAL") {
                if (item.localbodytype !== RURAL_TYPE) return false;
                if (
                    input.subdistrictCode &&
                    item.subdistrictcode.trim() !== input.subdistrictCode
                ) {
                    return false;
                }
                return true;
            }

            return false;
        });

        if (!matchingBody) {
            return {
                ok: false,
                message:
                    "Invalid local body selection for the chosen district.",
            };
        }

        localBodyCode = matchingBody.villagecode.trim();
        localBodyName = matchingBody.localbodynameenglish.trim();
        villageCode =
            input.settlementType === "RURAL" ? localBodyCode : null;
    }

    return {
        ok: true,
        data: {
            stateCode: state.code,
            stateName: state.name,
            districtCode: district.code,
            districtName: district.name,
            settlementType: input.settlementType,
            subdistrictCode: input.subdistrictCode,
            subdistrictName,
            localBodyCode,
            localBodyName,
            villageCode,
        },
    };
}
