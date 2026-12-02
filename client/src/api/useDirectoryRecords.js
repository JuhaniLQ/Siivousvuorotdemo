import { useEffect, useState } from "react";
import { loadRecords } from "./loadRecords.js";

export function useDirectoryRecords(resource) {
    const [records, setRecords] = useState(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;
        loadRecords(resource, signal).then((entries) => {
            if (!signal.aborted) setRecords(entries);
        }).catch(() => {
            if (!signal.aborted) setFailed(true);
        });
        return () => controller.abort();
    }, [resource]);

    return { records, setRecords, failed };
}
