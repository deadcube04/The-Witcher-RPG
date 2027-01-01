import { equal } from "node:assert/strict";
import { test } from "node:test";
import { meetsHistoricalNex } from "@/features/characters/historical-nex";

test("traditional queued choices use the earlier milestone rather than current NEX", () => {
	equal(meetsHistoricalNex("NEX 60%", 99, null, 45), false);
	equal(meetsHistoricalNex("NEX 30%", 99, null, 45), true);
});

test("separate level and NEX use actual historical NEX", () => {
	equal(meetsHistoricalNex("NEX 30%", 20, 10, 50), false);
	equal(meetsHistoricalNex("NEX 30%", 30, 10, 50), true);
});

test("ambiguous alternatives remain available for authoritative validation", () => {
	equal(meetsHistoricalNex("NEX 60% ou outro poder", 20, 10, 50), true);
	equal(meetsHistoricalNex("NEX 30% e NEX 60%", 30, 10, 50), false);
	equal(meetsHistoricalNex("For 2 ou Agi 2; NEX 30%", 20, 10, 50), false);
});
