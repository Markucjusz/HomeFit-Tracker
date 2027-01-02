(function (root) {
    "use strict";

    function backupRawStorage(storage, key, raw) {
        if (raw === null || raw === undefined) return true;
        const backupKey = `${key}-backup-v1`;
        try {
            if (storage.getItem(backupKey) === null) storage.setItem(backupKey, raw);
            return true;
        } catch (error) {
            return false;
        }
    }

    function loadCollectionSafely({ storage, key, normalize, label = key }) {
        let raw;
        try {
            raw = storage.getItem(key);
        } catch (error) {
            return { records: [], raw: null, writable: false, error: "read", backupCreated: false, backupFailed: false, rejectedRecords: 0, migrated: false };
        }

        if (raw === null) {
            return { records: [], raw: null, writable: true, error: null, backupCreated: false, backupFailed: false, rejectedRecords: 0, migrated: false };
        }

        let parsed;
        try {
            parsed = JSON.parse(raw);
        } catch (error) {
            const backupCreated = backupRawStorage(storage, key, raw);
            return { records: [], raw, writable: false, error: "json", backupCreated, backupFailed: !backupCreated, rejectedRecords: 0, migrated: false, label };
        }

        if (!Array.isArray(parsed)) {
            const backupCreated = backupRawStorage(storage, key, raw);
            return { records: [], raw, writable: false, error: "shape", backupCreated, backupFailed: !backupCreated, rejectedRecords: 0, migrated: false, label };
        }

        let records;
        try {
            records = parsed.map(normalize);
        } catch (error) {
            const backupCreated = backupRawStorage(storage, key, raw);
            return { records: [], raw, writable: false, error: "normalize", backupCreated, backupFailed: !backupCreated, rejectedRecords: parsed.length, migrated: false, label };
        }

        const rejectedRecords = records.filter(record => record == null).length;
        const acceptedRecords = records.filter(record => record != null);
        const migrated = rejectedRecords === 0 && JSON.stringify(acceptedRecords) !== JSON.stringify(parsed);
        const needsBackup = rejectedRecords > 0 || migrated;
        const backupCreated = needsBackup ? backupRawStorage(storage, key, raw) : false;
        const backupFailed = needsBackup && !backupCreated;

        return {
            records: acceptedRecords,
            raw,
            writable: rejectedRecords === 0 && !backupFailed,
            error: rejectedRecords > 0 ? "records" : null,
            backupCreated,
            backupFailed,
            rejectedRecords,
            migrated,
            label
        };
    }

    function loadJsonSafely({ storage, key, validate = value => value !== null && typeof value === "object" }) {
        let raw;
        try {
            raw = storage.getItem(key);
        } catch (error) {
            return { value: null, raw: null, writable: false, error: "read", backupCreated: false };
        }
        if (raw === null) return { value: null, raw: null, writable: true, error: null, backupCreated: false };
        let value;
        try {
            value = JSON.parse(raw);
        } catch (error) {
            const backupCreated = backupRawStorage(storage, key, raw);
            return { value: null, raw, writable: false, error: "json", backupCreated };
        }
        let valid = false;
        try { valid = Boolean(validate(value)); } catch (error) { valid = false; }
        if (!valid) {
            const backupCreated = backupRawStorage(storage, key, raw);
            return { value: null, raw, writable: false, error: "shape", backupCreated };
        }
        return { value, raw, writable: true, error: null, backupCreated: false };
    }

    function isValidWorkoutDraft(draft) {
        if (!draft || typeof draft !== "object" || Array.isArray(draft) ||
            typeof draft.name !== "string" || !Array.isArray(draft.items)) return false;
        return draft.items.every(item => {
            if (!item || typeof item !== "object" || Array.isArray(item)) return false;
            return typeof item.id === "string" && item.id.trim() !== "" &&
                typeof item.name === "string" && item.name.trim() !== "" &&
                Number.isInteger(item.sets) && item.sets >= 1 && item.sets <= 50 &&
                Number.isInteger(item.reps) && item.reps >= 1 && item.reps <= 500 &&
                typeof item.weight === "number" && Number.isFinite(item.weight) &&
                item.weight >= 0 && item.weight <= 1000;
        });
    }


    function isValidWorkoutPlan(plan) {
        if (!plan || typeof plan !== "object" || Array.isArray(plan) ||
            typeof plan.name !== "string" || plan.name.trim() === "" ||
            !Array.isArray(plan.items)) return false;
        return plan.items.every(item => item && typeof item === "object" && !Array.isArray(item) &&
            typeof item.name === "string" && item.name.trim() !== "" &&
            Number.isInteger(item.sets) && item.sets >= 1 && item.sets <= 50 &&
            Number.isInteger(item.reps) && item.reps >= 1 && item.reps <= 500 &&
            typeof item.weight === "number" && Number.isFinite(item.weight) &&
            item.weight >= 0 && item.weight <= 1000 &&
            (item.id === undefined || (typeof item.id === "string" && item.id.trim() !== "")));
    }

    function normalizeBoundedNumber(value, min, max, integer = true) {
        if (value === null || value === undefined || (typeof value === "string" && value.trim() === "")) return null;
        const number = Number(value);
        if (!Number.isFinite(number)) return null;
        const bounded = Math.min(max, Math.max(min, number));
        return integer ? Math.floor(bounded) : bounded;
    }


    function writeValuesTransactionally({ storage, entries, backupPrefix }) {
        const previous = Object.fromEntries(entries.map(({ key }) => [key, storage.getItem(key)]));
        const createdBackupKeys = [];
        try {
            entries.forEach(({ key, value }) => {
                const oldValue = previous[key];
                if (oldValue !== null) {
                    const backupKey = `${backupPrefix}-${key}`;
                    storage.setItem(backupKey, oldValue);
                    if (storage.getItem(backupKey) !== oldValue) {
                        throw new Error("Nie udało się potwierdzić utworzenia kopii przed importem.");
                    }
                    createdBackupKeys.push(backupKey);
                }
                if (value === null) storage.removeItem(key);
                else storage.setItem(key, value);
                if (storage.getItem(key) !== value) {
                    throw new Error("Nie udało się potwierdzić zapisu wszystkich danych importu.");
                }
            });
            return { success: true, rollbackComplete: true };
        } catch (error) {
            createdBackupKeys.forEach(backupKey => {
                try { storage.removeItem(backupKey); } catch (cleanupError) {}
            });
            let rollbackComplete = true;
            entries.forEach(({ key }) => {
                try {
                    if (previous[key] === null) storage.removeItem(key);
                    else storage.setItem(key, previous[key]);
                    if (storage.getItem(key) !== previous[key]) rollbackComplete = false;
                } catch (rollbackError) {
                    rollbackComplete = false;
                }
            });
            return { success: false, rollbackComplete, error };
        }
    }

    function saveCollectionSafely({ storage, key, records, writable = true }) {
        if (!writable) return false;
        try {
            storage.setItem(key, JSON.stringify(records));
            return true;
        } catch (error) {
            return false;
        }
    }

    const api = { backupRawStorage, loadCollectionSafely, loadJsonSafely, isValidWorkoutDraft, isValidWorkoutPlan, normalizeBoundedNumber, writeValuesTransactionally, saveCollectionSafely };
    if (typeof module !== "undefined" && module.exports) module.exports = api;
    root.HomeFitStorage = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
