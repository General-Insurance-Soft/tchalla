"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { getNotifications, markNotificationsRead } from "../../service/model";

const icon = {
    danger: "bi-x-circle text-danger",
    warning: "bi-exclamation-triangle text-warning",
    info: "bi-info-circle text-primary"
};

export default function Notifications() {
    const [notifications, setNotifications] = useState([]);
    const [warnings, setWarnings] = useState([]);
    const [error, setError] = useState("");
    const [selected, setSelected] = useState(null);
    const [busy, setBusy] = useState(false);
    const revision = useRef(0);
    const modalRef = useRef(null);
    const bellRef = useRef(null);

    const refresh = useCallback(async () => {
        const requestRevision = revision.current;
        const result = await getNotifications();
        if (requestRevision !== revision.current) return;
        if (result?.error) {
            setError(result.error);
            return;
        }
        if (!Array.isArray(result?.notifications) || !Array.isArray(result?.warnings)) {
            setError("The notification service returned an invalid response.");
            return;
        }
        setNotifications(result.notifications);
        setWarnings(result.warnings);
        setError("");
    }, []);

    useEffect(() => {
        refresh();
        const timer = setInterval(refresh, 5 * 60 * 1000);
        return () => clearInterval(timer);
    }, [refresh]);

    useEffect(() => {
        if (!selected) return;
        const previousFocus = document.activeElement;
        const bell = bellRef.current;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        modalRef.current?.focus();
        const handleKeyDown = event => {
            if (event.key === "Escape") setSelected(null);
            if (event.key === "Tab") {
                const controls = modalRef.current?.querySelectorAll('button:not([disabled]), a[href]');
                if (!controls?.length) return;
                const first = controls[0];
                const last = controls[controls.length - 1];
                if (event.shiftKey && (document.activeElement === first || document.activeElement === modalRef.current)) {
                    event.preventDefault();
                    last.focus();
                } else if (!event.shiftKey && document.activeElement === last) {
                    event.preventDefault();
                    first.focus();
                }
            }
        };
        document.addEventListener("keydown", handleKeyDown);
        return () => {
            document.removeEventListener("keydown", handleKeyDown);
            document.body.style.overflow = previousOverflow;
            if (previousFocus?.isConnected) previousFocus.focus();
            else bell?.focus();
        };
    }, [selected]);

    const markRead = async (keys) => {
        if (!keys.length) return;
        setBusy(true);
        setError("");
        for (let offset = 0; offset < keys.length; offset += 1000) {
            const batch = keys.slice(offset, offset + 1000);
            const result = await markNotificationsRead(batch);
            if (result?.error) {
                setError(result.error);
                setBusy(false);
                return;
            }
            revision.current += 1;
            const marked = new Set(batch);
            setNotifications(current => current.filter(item => !marked.has(item.key)));
        }
        setBusy(false);
    };

    const open = (notification) => {
        setSelected(notification);
        markRead([notification.key]);
    };

    return <>
        <li className="nav-item dropdown">
            <button ref={bellRef} type="button" className="nav-link nav-icon border-0 bg-transparent" data-bs-toggle="dropdown"
                aria-label={`Notifications: ${notifications.length} unread`} aria-expanded="false">
                <i className="bi bi-bell" />
                {notifications.length > 0
                    ? <span className="badge bg-primary badge-number">{notifications.length}</span>
                    : (error || warnings.length > 0) && <span className="badge bg-warning text-dark badge-number">!</span>}
            </button>
            <div className="dropdown-menu dropdown-menu-end dropdown-menu-arrow notifications p-0"
                style={{ minWidth: "min(360px, 90vw)" }}>
                <div className="dropdown-header d-flex align-items-center justify-content-between gap-2">
                    <span>{notifications.length} unread notification{notifications.length === 1 ? "" : "s"}</span>
                    <button type="button" className="btn btn-link btn-sm p-0" disabled={busy || !notifications.length}
                        onClick={() => markRead(notifications.map(item => item.key))}>
                        Mark all read
                    </button>
                </div>
                {(error || warnings.length > 0) && <div className="alert alert-warning small mx-2 mb-2" role="alert">
                    {error && <div>{error}</div>}
                    {warnings.map(warning => <div key={warning}>{warning}</div>)}
                    <button type="button" className="btn btn-link btn-sm p-0" onClick={refresh}>Retry</button>
                </div>}
                <div style={{ maxHeight: "55vh", overflowY: "auto" }}>
                    {!notifications.length && !error && <div className="text-muted small p-3">No unread notifications.</div>}
                    {notifications.map(item => <button key={item.key} type="button"
                        className="notification-item w-100 text-start border-0 border-top bg-transparent"
                        disabled={busy} onClick={() => open(item)}>
                        <i className={`bi ${icon[item.severity] || icon.info}`} />
                        <div><h4>{item.title}</h4><p>{item.summary}</p></div>
                    </button>)}
                </div>
            </div>
        </li>
        {selected && <>
            <div className="modal-backdrop fade show" />
            <div ref={modalRef} className="modal fade show d-block" tabIndex="-1" role="dialog" aria-modal="true"
                aria-labelledby="notificationDetailsTitle" onClick={() => setSelected(null)}>
                <div className="modal-dialog modal-dialog-centered" onClick={event => event.stopPropagation()}>
                    <div className="modal-content">
                        <div className="modal-header">
                            <h5 className="modal-title" id="notificationDetailsTitle">{selected.title}</h5>
                            <button type="button" className="btn-close" aria-label="Close" onClick={() => setSelected(null)} />
                        </div>
                        <div className="modal-body">
                            <p>{selected.details}</p>
                            {error && <div className="alert alert-warning" role="alert">{error}</div>}
                        </div>
                        <div className="modal-footer">
                            <button type="button" className="btn btn-secondary" onClick={() => setSelected(null)}>Close</button>
                            {selected.link && <Link className="btn btn-primary" href={selected.link}
                                onClick={() => setSelected(null)}>View details</Link>}
                        </div>
                    </div>
                </div>
            </div>
        </>}
    </>;
}
