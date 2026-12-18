'use client'

import React, { useEffect, useState } from "react";
import {
    createGeneralSettings,
    deleteGeneralSettings,
    getGeneralSettings,
    updateGeneralSettings
} from "../../../lib/service/model";

const getErrorMessage = (result, fallback) => result?.message || fallback;

export default function GeneralSettingsForm({ section, title, defaults, children }) {
    const [form, setForm] = useState(defaults);
    const [savedSettings, setSavedSettings] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");
    const [statusMessage, setStatusMessage] = useState("");

    useEffect(() => {
        let isMounted = true;
        const loadSettings = async () => {
            const result = await getGeneralSettings(section);
            if (!isMounted) return;
            if (result?.message) {
                setErrorMessage(result.message);
            } else if (!Array.isArray(result)) {
                setErrorMessage(`Could not load ${title.toLowerCase()}.`);
            } else if (result.length > 0) {
                setSavedSettings(result[0]);
                setForm({ ...defaults, ...result[0] });
            }
            setLoading(false);
        };
        loadSettings();
        return () => {
            isMounted = false;
        };
    }, [defaults, section, title]);

    const setValue = (field, value) => {
        setForm((currentForm) => ({ ...currentForm, [field]: value }));
    };

    const saveSettings = async (event) => {
        event.preventDefault();
        setSaving(true);
        setErrorMessage("");
        setStatusMessage("");
        const { id, updatedAt, ...payload } = form;
        const result = savedSettings
            ? await updateGeneralSettings(section, savedSettings.id, payload)
            : await createGeneralSettings(section, payload);
        setSaving(false);
        if (result?.message) {
            setErrorMessage(getErrorMessage(result, `Could not save ${title.toLowerCase()}.`));
            return;
        }
        setSavedSettings(result);
        setForm({ ...defaults, ...result });
        setStatusMessage(`${title} saved.`);
    };

    const removeSettings = async () => {
        if (!savedSettings) return;
        setDeleting(true);
        setErrorMessage("");
        const result = await deleteGeneralSettings(section, savedSettings.id);
        setDeleting(false);
        if (result?.message?.startsWith("Could not") || result?.message?.startsWith("Error")) {
            setErrorMessage(result.message);
            return;
        }
        setSavedSettings(null);
        setForm(defaults);
        setShowDeleteConfirmation(false);
        setStatusMessage(`${title} removed. The form has returned to its defaults.`);
    };

    if (loading) {
        return <div className="py-4 text-center">Loading {title.toLowerCase()}…</div>;
    }

    return (
        <div className="row mt-3">
            {errorMessage && <div className="alert alert-danger" role="alert">{errorMessage}</div>}
            {statusMessage && <div className="alert alert-success" role="status">{statusMessage}</div>}
            <form onSubmit={saveSettings}>
                {children({ form, setValue })}
                <div className="col-12 d-flex flex-wrap justify-content-between gap-2 mt-3">
                    <div className="d-flex gap-2">
                        <button className="btn btn-primary" type="submit" disabled={saving}>
                            {saving ? "Saving…" : savedSettings ? "Save changes" : `Save ${title.toLowerCase()}`}
                        </button>
                        {savedSettings && (
                            <button
                                className="btn btn-outline-danger"
                                type="button"
                                onClick={() => setShowDeleteConfirmation(true)}
                            >
                                Remove settings
                            </button>
                        )}
                    </div>
                    {savedSettings?.updatedAt && (
                        <span className="small text-muted align-self-center">
                            Last saved {new Date(savedSettings.updatedAt).toLocaleString()}
                        </span>
                    )}
                </div>
            </form>

            {showDeleteConfirmation && (
                <>
                    <div className="modal fade show d-block" role="dialog" tabIndex="-1" aria-modal="true"
                        aria-labelledby={`${section}-settings-delete-title`}>
                        <div className="modal-dialog modal-dialog-centered">
                            <div className="modal-content">
                                <div className="modal-header">
                                    <h2 className="modal-title fs-5" id={`${section}-settings-delete-title`}>
                                        Remove {title.toLowerCase()}?
                                    </h2>
                                    <button
                                        type="button"
                                        className="btn-close"
                                        aria-label="Close"
                                        disabled={deleting}
                                        onClick={() => setShowDeleteConfirmation(false)}
                                    />
                                </div>
                                <div className="modal-body">
                                    This removes the saved settings for your organization. You can create them again later.
                                </div>
                                <div className="modal-footer">
                                    <button
                                        type="button"
                                        className="btn btn-secondary"
                                        disabled={deleting}
                                        onClick={() => setShowDeleteConfirmation(false)}
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="button"
                                        className="btn btn-danger"
                                        disabled={deleting}
                                        onClick={removeSettings}
                                    >
                                        {deleting ? "Removing…" : "Remove settings"}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div className="modal-backdrop fade show" />
                </>
            )}
        </div>
    );
}
