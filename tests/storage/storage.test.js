const test = require("node:test");
const assert = require("node:assert/strict");
const { loadCollectionSafely, loadJsonSafely, isValidWorkoutDraft, isValidWorkoutPlan, normalizeBoundedNumber, writeValuesTransactionally, saveCollectionSafely } = require("../../js/storage.js");

function memoryStorage(initial = {}) {
    const data = new Map(Object.entries(initial));
    return {
        getItem(key) { return data.has(key) ? data.get(key) : null; },
        setItem(key, value) { data.set(key, String(value)); },
        removeItem(key) { data.delete(key); },
        data
    };
}

const identity = value => value;

test("missing collection is an empty, writable collection", () => {
    const storage = memoryStorage();
    const result = loadCollectionSafely({ storage, key: "plans", normalize: identity });
    assert.deepEqual(result.records, []);
    assert.equal(result.writable, true);
    assert.equal(storage.getItem("plans-backup-v1"), null);
});

test("valid collection loads without creating an unnecessary backup", () => {
    const raw = JSON.stringify([{ id: "p1" }]);
    const storage = memoryStorage({ plans: raw });
    const result = loadCollectionSafely({ storage, key: "plans", normalize: identity });
    assert.deepEqual(result.records, [{ id: "p1" }]);
    assert.equal(result.writable, true);
    assert.equal(storage.getItem("plans-backup-v1"), null);
});

test("format migration creates a raw backup before allowing a save", () => {
    const raw = JSON.stringify([{ name: "Old plan" }]);
    const storage = memoryStorage({ plans: raw });
    const result = loadCollectionSafely({
        storage, key: "plans",
        normalize: value => ({ ...value, id: "generated" })
    });
    assert.equal(result.migrated, true);
    assert.equal(result.writable, true);
    assert.equal(storage.getItem("plans-backup-v1"), raw);
    assert.equal(saveCollectionSafely({ storage, key: "plans", records: result.records, writable: result.writable }), true);
});

test("unrecognized records are excluded from the view but raw data is preserved and writes are blocked", () => {
    const raw = JSON.stringify([{ id: "good" }, { invalid: true }]);
    const storage = memoryStorage({ history: raw });
    const result = loadCollectionSafely({
        storage, key: "history",
        normalize: value => value.id ? value : null
    });
    assert.deepEqual(result.records, [{ id: "good" }]);
    assert.equal(result.rejectedRecords, 1);
    assert.equal(result.writable, false);
    assert.equal(storage.getItem("history"), raw);
    assert.equal(storage.getItem("history-backup-v1"), raw);
    assert.equal(saveCollectionSafely({ storage, key: "history", records: [], writable: result.writable }), false);
    assert.equal(storage.getItem("history"), raw);
});

test("invalid JSON is backed up and never overwritten", () => {
    const raw = "{ broken json";
    const storage = memoryStorage({ history: raw });
    const result = loadCollectionSafely({ storage, key: "history", normalize: identity });
    assert.equal(result.error, "json");
    assert.equal(result.writable, false);
    assert.equal(storage.getItem("history-backup-v1"), raw);
    assert.equal(saveCollectionSafely({ storage, key: "history", records: [], writable: result.writable }), false);
    assert.equal(storage.getItem("history"), raw);
});

test("non-array JSON is backed up and writes are blocked", () => {
    const raw = JSON.stringify({ id: "not-an-array" });
    const storage = memoryStorage({ plans: raw });
    const result = loadCollectionSafely({ storage, key: "plans", normalize: identity });
    assert.equal(result.error, "shape");
    assert.equal(result.writable, false);
    assert.equal(storage.getItem("plans-backup-v1"), raw);
});

test("the first backup is never replaced by a later backup", () => {
    const storage = memoryStorage({ "plans-backup-v1": "first copy" });
    const result = loadCollectionSafely({
        storage, key: "plans",
        normalize: value => value,
    });
    assert.equal(result.writable, true);
    assert.equal(storage.getItem("plans-backup-v1"), "first copy");
});

test("storage quota/write failures return false instead of throwing", () => {
    const storage = {
        getItem() { return null; },
        setItem() { throw new Error("quota"); }
    };
    assert.equal(saveCollectionSafely({ storage, key: "plans", records: [], writable: true }), false);
});


test("raw source string is returned for safe migration backup", () => {
    const raw = JSON.stringify([{ name: "Legacy plan" }]);
    const storage = memoryStorage({ plans: raw });
    const result = loadCollectionSafely({ storage, key: "plans", normalize: identity });
    assert.equal(result.raw, raw);
});


test("valid JSON object loads without changing its stored value", () => {
    const raw = JSON.stringify({ name: "Upper body", items: [] });
    const storage = memoryStorage({ draft: raw });
    const result = loadJsonSafely({ storage, key: "draft", validate: value => Array.isArray(value.items) });
    assert.deepEqual(result.value, { name: "Upper body", items: [] });
    assert.equal(result.writable, true);
    assert.equal(storage.getItem("draft-backup-v1"), null);
});

test("malformed draft JSON is backed up and marked non-writable", () => {
    const raw = "{ unfinished";
    const storage = memoryStorage({ draft: raw });
    const result = loadJsonSafely({ storage, key: "draft" });
    assert.equal(result.error, "json");
    assert.equal(result.writable, false);
    assert.equal(result.backupCreated, true);
    assert.equal(storage.getItem("draft"), raw);
    assert.equal(storage.getItem("draft-backup-v1"), raw);
});

test("invalid draft shape is backed up and cannot be overwritten by later writes", () => {
    const raw = JSON.stringify({ name: "Broken", items: "not-an-array" });
    const storage = memoryStorage({ draft: raw });
    const result = loadJsonSafely({ storage, key: "draft", validate: value => Array.isArray(value.items) });
    assert.equal(result.error, "shape");
    assert.equal(result.writable, false);
    assert.equal(storage.getItem("draft-backup-v1"), raw);
    assert.equal(saveCollectionSafely({ storage, key: "draft", records: [], writable: result.writable }), false);
    assert.equal(storage.getItem("draft"), raw);
});

test("workout draft validation rejects incomplete or malformed items", () => {
    const validDraft = {
        name: "Trening A",
        items: [{ id: "push-up", name: "Pompki", sets: 3, reps: 10, weight: 0 }]
    };
    assert.equal(isValidWorkoutDraft(validDraft), true);
    assert.equal(isValidWorkoutDraft({ name: "Trening A", items: [{}] }), false);
    assert.equal(isValidWorkoutDraft({ name: "Trening A", items: [{ id: "x", name: "Ćwiczenie", sets: 0, reps: 10, weight: 0 }] }), false);
    assert.equal(isValidWorkoutDraft({ name: "Trening A", items: [{ id: "x", name: "Ćwiczenie", sets: 3, reps: 10, weight: Infinity }] }), false);
});

test("incomplete workout draft is backed up and protected from overwrite", () => {
    const raw = JSON.stringify({ name: "Trening A", items: [{}] });
    const storage = memoryStorage({ draft: raw });
    const result = loadJsonSafely({ storage, key: "draft", validate: isValidWorkoutDraft });
    assert.equal(result.error, "shape");
    assert.equal(result.backupCreated, true);
    assert.equal(result.writable, false);
    assert.equal(storage.getItem("draft"), raw);
    assert.equal(storage.getItem("draft-backup-v1"), raw);
});

test("bounded numeric normalization rejects non-finite history values", () => {
    for (const value of [Infinity, -Infinity, NaN, "Infinity", "-Infinity"]) {
        assert.equal(normalizeBoundedNumber(value, 0, 1000), null);
    }
});

test("bounded numeric normalization clamps finite values and preserves decimal weights", () => {
    assert.equal(normalizeBoundedNumber(-10, 0, 50), 0);
    assert.equal(normalizeBoundedNumber(999, 0, 50), 50);
    assert.equal(normalizeBoundedNumber(12.75, 0, 1000, false), 12.75);
    assert.equal(normalizeBoundedNumber(3.9, 0, 50), 3);
});


test("bounded numeric normalization rejects missing and blank values", () => {
    for (const value of [null, undefined, ""]) {
        assert.equal(normalizeBoundedNumber(value, 0, 1000), null);
    }
});


test("workout plan validation rejects malformed plans before backup import", () => {
    const valid = { name: "Trening A", items: [{ id: "push-up", name: "Pompki", sets: 3, reps: 10, weight: 0 }] };
    assert.equal(isValidWorkoutPlan(valid), true);
    assert.equal(isValidWorkoutPlan({ ...valid, items: [{}] }), false);
    assert.equal(isValidWorkoutPlan({ ...valid, items: [{ ...valid.items[0], reps: 501 }] }), false);
    assert.equal(isValidWorkoutPlan({ ...valid, items: [{ ...valid.items[0], weight: Infinity }] }), false);
    assert.equal(isValidWorkoutPlan({ ...valid, name: " " }), false);
});


test("transactional import writes all values and keeps pre-import backups", () => {
    const storage = memoryStorage({ draft: "old-draft", plans: "old-plans", history: "old-history" });
    const result = writeValuesTransactionally({
        storage, backupPrefix: "before-import",
        entries: [{ key: "draft", value: "new-draft" }, { key: "plans", value: "new-plans" }, { key: "history", value: "new-history" }]
    });
    assert.equal(result.success, true);
    assert.equal(storage.getItem("draft"), "new-draft");
    assert.equal(storage.getItem("plans"), "new-plans");
    assert.equal(storage.getItem("history"), "new-history");
    assert.equal(storage.getItem("before-import-draft"), "old-draft");
    assert.equal(storage.getItem("before-import-plans"), "old-plans");
    assert.equal(storage.getItem("before-import-history"), "old-history");
});

test("transactional import rolls back earlier writes when a later write fails", () => {
    const storage = memoryStorage({ draft: "old-draft", plans: "old-plans", history: "old-history" });
    const originalSet = storage.setItem.bind(storage);
    let fail = true;
    storage.setItem = (key, value) => {
        if (key === "history" && value === "new-history" && fail) {
            fail = false;
            throw new Error("quota");
        }
        originalSet(key, value);
    };
    const result = writeValuesTransactionally({
        storage, backupPrefix: "before-import",
        entries: [{ key: "draft", value: "new-draft" }, { key: "plans", value: "new-plans" }, { key: "history", value: "new-history" }]
    });
    assert.equal(result.success, false);
    assert.equal(result.rollbackComplete, true);
    assert.equal(storage.getItem("draft"), "old-draft");
    assert.equal(storage.getItem("plans"), "old-plans");
    assert.equal(storage.getItem("history"), "old-history");
    assert.equal(storage.getItem("before-import-draft"), null);
    assert.equal(storage.getItem("before-import-plans"), null);
});

test("transactional import reports incomplete rollback when restoration fails", () => {
    const storage = memoryStorage({ draft: "old-draft", plans: "old-plans" });
    const originalSet = storage.setItem.bind(storage);
    storage.setItem = (key, value) => {
        if (key === "plans" && value === "new-plans") throw new Error("quota");
        if (key === "draft" && value === "old-draft") throw new Error("quota");
        originalSet(key, value);
    };
    const result = writeValuesTransactionally({
        storage, backupPrefix: "before-import",
        entries: [{ key: "draft", value: "new-draft" }, { key: "plans", value: "new-plans" }]
    });
    assert.equal(result.success, false);
    assert.equal(result.rollbackComplete, false);
});
