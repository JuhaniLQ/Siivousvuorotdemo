import { useEffect, useState } from "react";
import { subscribeToDemoChanges } from "./apiUrl.js";
import { loadRecords } from "./loadRecords.js";

export function useDirectoryRecords(resource) {
    const [records, setRecords] = useState(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;
        function refresh() {
            loadRecords(resource, signal).then((entries) => {
                if (signal.aborted) return;
                setRecords(entries);
                setFailed(false);
            }).catch(() => {
                if (!signal.aborted) setFailed(true);
            });
        }
        const unsubscribe = subscribeToDemoChanges(refresh);
        refresh();
        return () => {
            unsubscribe?.();
            controller.abort();
        };
    }, [resource]);

    return { records, setRecords, failed };
}
