#!/usr/bin/env node
/**
 * Imports official India Post PIN code CSV (data.gov.in All India Pincode Directory)
 * into PostgreSQL PincodeLocality table.
 *
 * Usage:
 *   node scripts/import-pincodes.mjs /path/to/all_india_pincode_directory.csv
 */
import "dotenv/config";
import { createReadStream } from "fs";
import { createInterface } from "readline";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client.ts";

function parseCsvLine(line) {
    const fields = [];
    let current = "";
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
            if (inQuotes && line[i + 1] === '"') {
                current += '"';
                i++;
            } else {
                inQuotes = !inQuotes;
            }
        } else if (ch === "," && !inQuotes) {
            fields.push(current.trim());
            current = "";
        } else {
            current += ch;
        }
    }
    fields.push(current.trim());
    return fields;
}

function getField(row, keys) {
    for (const key of keys) {
        if (row[key] !== undefined && row[key] !== "") {
            return row[key];
        }
    }
    return null;
}

function parseOptionalFloat(value) {
    if (!value || value === "NA" || value === "null") return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
}

async function main() {
    const csvPath = process.argv[2];
    if (!csvPath) {
        console.error(
            "Usage: node scripts/import-pincodes.mjs <path-to-india-post.csv>"
        );
        process.exit(1);
    }

    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
        console.error("DATABASE_URL is not configured.");
        process.exit(1);
    }

    const adapter = new PrismaPg({ connectionString });
    const prisma = new PrismaClient({ adapter });

    const rl = createInterface({
        input: createReadStream(csvPath, { encoding: "utf-8" }),
        crlfDelay: Infinity,
    });

    let headers = null;
    let batch = [];
    let totalInserted = 0;
    const BATCH_SIZE = 1000;

    for await (const rawLine of rl) {
        const line = rawLine.trim();
        if (!line) continue;

        const values = parseCsvLine(line);
        if (!headers) {
            headers = values.map((h) => h.toLowerCase().replace(/\s+/g, ""));
            continue;
        }

        const row = {};
        for (let i = 0; i < headers.length; i++) {
            row[headers[i]] = values[i] ?? "";
        }

        const pincode = getField(row, ["pincode"]);
        const officeName = getField(row, ["officename"]);
        const districtName = getField(row, ["districtname", "district"]);
        const stateName = getField(row, ["statename", "state"]);

        if (!pincode || !/^\d{6}$/.test(pincode) || !officeName || !districtName || !stateName) {
            continue;
        }

        batch.push({
            pincode,
            officeName: officeName.slice(0, 150),
            officeType: getField(row, ["officetype"])?.slice(0, 20) ?? null,
            deliveryStatus:
                getField(row, ["deliverystatus", "delivery"])?.slice(0, 30) ??
                null,
            divisionName:
                getField(row, ["divisionname"])?.slice(0, 100) ?? null,
            regionName: getField(row, ["regionname"])?.slice(0, 100) ?? null,
            circleName: getField(row, ["circlename"])?.slice(0, 100) ?? null,
            taluka:
                getField(row, ["taluk", "taluka", "subdistrict"])?.slice(
                    0,
                    100
                ) ?? null,
            districtName: districtName.slice(0, 100),
            stateName: stateName.slice(0, 100),
            latitude: parseOptionalFloat(getField(row, ["latitude"])),
            longitude: parseOptionalFloat(getField(row, ["longitude"])),
            source: "India Post OGD",
        });

        if (batch.length >= BATCH_SIZE) {
            const res = await prisma.pincodeLocality.createMany({
                data: batch,
                skipDuplicates: true,
            });
            totalInserted += res.count;
            batch = [];
        }
    }

    if (batch.length > 0) {
        const res = await prisma.pincodeLocality.createMany({
            data: batch,
            skipDuplicates: true,
        });
        totalInserted += res.count;
    }

    console.log(`Imported ${totalInserted} PIN code locality records.`);
    await prisma.$disconnect();
}

main().catch((err) => {
    console.error("Import failed:", err);
    process.exit(1);
});
