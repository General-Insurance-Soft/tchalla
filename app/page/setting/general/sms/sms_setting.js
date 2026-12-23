'use client'

import React, { useEffect, useState } from "react";
import {
    createSmsSettings,
    deleteSmsSettings,
    getSmsSettings,
    getSmsTemplates,
    updateSmsSettings
} from "../../../../lib/service/model";

const weekDays = [
    { value: "MONDAY", label: "Monday" },
    { value: "TUESDAY", label: "Tuesday" },
    { value: "WEDNESDAY", label: "Wednesday" },
    { value: "THURSDAY", label: "Thursday" },
    { value: "FRIDAY", label: "Friday" },
    { value: "SATURDAY", label: "Saturday" },
    { value: "SUNDAY", label: "Sunday" }
];

const fallbackTimeZones = [
    "Africa/Nairobi",
    "Africa/Johannesburg",
    "America/Chicago",
    "America/Los_Angeles",
    "America/New_York",
    "Asia/Dubai",
    "Asia/Kolkata",
    "Asia/Singapore",
    "Australia/Sydney",
    "Europe/London",
    "Europe/Paris",
    "Pacific/Auckland"
];

const timeZoneOptions = [...new Set([
    "UTC",
    ...(typeof Intl.supportedValuesOf === "function"
        ? Intl.supportedValuesOf("timeZone")
        : fallbackTimeZones)
])].sort((a, b) => a.localeCompare(b));

const createDefaultSettings = () => ({
    enabled: false,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
    sendWindowStart: "08:00",
    sendWindowEnd: "20:00",
    blockedDays: [],
    birthdayMessagesEnabled: false,
    birthdayTemplateId: "",
    policyExpiryRemindersEnabled: false,
    policyExpiryTemplateId: "",
    policyExpiryDaysBefore: 7,
    lowCreditAlertsEnabled: false,
    lowCreditThreshold: 100,
    creditAlertPhone: "",
    retentionDays: 90,
    retainIndefinitely: false
});

const getErrorMessage = (result, fallback) => result?.message || fallback;

const settingsToForm = (settings) => ({
    ...createDefaultSettings(),
    ...settings,
    birthdayTemplateId: settings.birthdayTemplateId ?? "",
    policyExpiryTemplateId: settings.policyExpiryTemplateId ?? "",
    sendWindowStart: settings.sendWindowStart?.slice(0, 5) || "08:00",
    sendWindowEnd: settings.sendWindowEnd?.slice(0, 5) || "20:00",
    retentionDays: settings.retentionDays ?? 90,
    retainIndefinitely: settings.retentionDays == null
});

export default function SmsSetting() {
    const [form, setForm] = useState(createDefaultSettings);
    const [savedSettings, setSavedSettings] = useState(null);
    const [templates, setTemplates] = useState([]);
    const [templatesLoaded, setTemplatesLoaded] = useState(false);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");
    const [statusMessage, setStatusMessage] = useState("");
    const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false);

    useEffect(() => {
        let isMounted = true;
        const loadSettings = async () => {
            const [result, templateResult] = await Promise.all([getSmsSettings(), getSmsTemplates()]);
            if (!isMounted) return;
            if (result?.message) {
                setErrorMessage(result.message);
            } else if (!Array.isArray(result)) {
                setErrorMessage("Could not load SMS settings.");
            } else if (result.length > 0) {
                setSavedSettings(result[0]);
                setForm(settingsToForm(result[0]));
            }
            if (Array.isArray(templateResult)) {
                setTemplates(templateResult);
                setTemplatesLoaded(true);
            } else {
                setErrorMessage(templateResult?.message || "Could not load SMS templates.");
            }
            setLoading(false);
        };
        loadSettings();
        return () => {
            isMounted = false;
        };
    }, []);

    const updateForm = (field, value) => {
        setForm((currentForm) => ({ ...currentForm, [field]: value }));
    };

    const toggleBlockedDay = (day) => {
        setForm((currentForm) => ({
            ...currentForm,
            blockedDays: currentForm.blockedDays.includes(day)
                ? currentForm.blockedDays.filter((blockedDay) => blockedDay !== day)
                : [...currentForm.blockedDays, day]
        }));
    };

    const saveSettings = async (event) => {
        event.preventDefault();
        setSaving(true);
        setErrorMessage("");
        setStatusMessage("");
        const payload = {
            enabled: form.enabled,
            timeZone: form.timeZone.trim(),
            sendWindowStart: form.sendWindowStart,
            sendWindowEnd: form.sendWindowEnd,
            blockedDays: form.blockedDays,
            birthdayMessagesEnabled: form.birthdayMessagesEnabled,
            birthdayTemplateId: form.birthdayTemplateId ? Number(form.birthdayTemplateId) : null,
            policyExpiryRemindersEnabled: form.policyExpiryRemindersEnabled,
            policyExpiryTemplateId: form.policyExpiryTemplateId ? Number(form.policyExpiryTemplateId) : null,
            policyExpiryDaysBefore: Number(form.policyExpiryDaysBefore),
            lowCreditAlertsEnabled: form.lowCreditAlertsEnabled,
            lowCreditThreshold: Number(form.lowCreditThreshold),
            creditAlertPhone: form.creditAlertPhone.trim(),
            retentionDays: form.retainIndefinitely ? null : Number(form.retentionDays)
        };
        const result = savedSettings
            ? await updateSmsSettings(savedSettings.id, payload)
            : await createSmsSettings(payload);
        setSaving(false);
        if (result?.message) {
            setErrorMessage(getErrorMessage(result, "Could not save SMS settings."));
            return;
        }
        setSavedSettings(result);
        setForm(settingsToForm(result));
        setStatusMessage("SMS settings saved.");
    };

    const removeSettings = async () => {
        if (!savedSettings) return;
        setDeleting(true);
        setErrorMessage("");
        const result = await deleteSmsSettings(savedSettings.id);
        setDeleting(false);
        if (result?.message?.startsWith("Could not") || result?.message?.startsWith("Error")) {
            setErrorMessage(result.message);
            return;
        }
        setSavedSettings(null);
        setForm(createDefaultSettings());
        setShowDeleteConfirmation(false);
        setStatusMessage("SMS settings removed. The form has returned to its defaults.");
    };

    if (loading) {
        return <div className="py-4 text-center">Loading SMS settings…</div>;
    }

    return (
        <div className="row mt-3">
            {errorMessage && <div className="alert alert-danger" role="alert">{errorMessage}</div>}
            {statusMessage && <div className="alert alert-success" role="status">{statusMessage}</div>}
            <div className="col-12">
                <div className="alert alert-info" role="note">
                    These are default preferences for supported SMS workflows. Saving settings does not send messages by itself.
                </div>
            </div>
            <form onSubmit={saveSettings}>
                <div className="row g-3">
                    <div className="col-xl-7">
                        <div className="card h-100">
                            <div className="card-body">
                                <h6 className="tc-card-header">Sending schedule</h6>
                                <hr />
                                <div className="form-check form-switch mb-3">
                                    <input
                                        id="sms-enabled"
                                        className="form-check-input"
                                        type="checkbox"
                                        role="switch"
                                        checked={form.enabled}
                                        onChange={(event) => updateForm("enabled", event.target.checked)}
                                    />
                                    <label className="form-check-label fw-semibold" htmlFor="sms-enabled">
                                        Enable scheduled SMS messages
                                    </label>
                                    <div className="form-text">
                                        Turn this off to pause scheduled SMS workflows without removing their settings.
                                    </div>
                                </div>
                                <div className="row g-3">
                                    <div className="col-md-6">
                                        <label className="form-label" htmlFor="sms-timezone">Time zone</label>
                                        <select
                                            id="sms-timezone"
                                            className="form-select"
                                            value={form.timeZone}
                                            onChange={(event) => updateForm("timeZone", event.target.value)}
                                            required
                                        >
                                            {timeZoneOptions.map((timeZone) => (
                                                <option value={timeZone} key={timeZone}>{timeZone}</option>
                                            ))}
                                            {!timeZoneOptions.includes(form.timeZone) && (
                                                <option value={form.timeZone}>{form.timeZone}</option>
                                            )}
                                        </select>
                                        <div className="form-text">Scheduled hours use the selected time zone.</div>
                                    </div>
                                    <div className="col-md-6">
                                        <label className="form-label">Allowed sending hours</label>
                                        <div className="input-group">
                                            <input
                                                aria-label="Sending window starts at"
                                                className="form-control"
                                                type="time"
                                                value={form.sendWindowStart}
                                                onChange={(event) => updateForm("sendWindowStart", event.target.value)}
                                                required
                                            />
                                            <span className="input-group-text">to</span>
                                            <input
                                                aria-label="Sending window ends at"
                                                className="form-control"
                                                type="time"
                                                value={form.sendWindowEnd}
                                                onChange={(event) => updateForm("sendWindowEnd", event.target.value)}
                                                required
                                            />
                                        </div>
                                        <div className="form-text">Messages are only scheduled during this local-time window.</div>
                                    </div>
                                </div>
                                <fieldset className="mt-4">
                                    <legend className="form-label fs-6">Do not send on</legend>
                                    <div className="d-flex flex-wrap gap-3">
                                        {weekDays.map((day) => (
                                            <div className="form-check" key={day.value}>
                                                <input
                                                    id={`sms-block-${day.value}`}
                                                    className="form-check-input"
                                                    type="checkbox"
                                                    checked={form.blockedDays.includes(day.value)}
                                                    onChange={() => toggleBlockedDay(day.value)}
                                                />
                                                <label className="form-check-label" htmlFor={`sms-block-${day.value}`}>
                                                    {day.label}
                                                </label>
                                            </div>
                                        ))}
                                    </div>
                                    <div className="form-text">Leave all days unchecked to allow messages every day.</div>
                                </fieldset>
                            </div>
                        </div>
                    </div>
                    <div className="col-xl-5">
                        <div className="card h-100">
                            <div className="card-body">
                                <h6 className="tc-card-header">Automated reminders</h6>
                                <hr />
                                <p className="form-text">Choose an existing template or use the default message. Create templates in <a href="/page/crm/sms">CRM → SMS</a>. Template changes apply to future reminders.</p>
                                <div className="form-check form-switch mb-3">
                                    <input
                                        id="sms-birthday"
                                        className="form-check-input"
                                        type="checkbox"
                                        role="switch"
                                        checked={form.birthdayMessagesEnabled}
                                        onChange={(event) => updateForm("birthdayMessagesEnabled", event.target.checked)}
                                    />
                                    <label className="form-check-label" htmlFor="sms-birthday">
                                        Send birthday messages to clients
                                    </label>
                                </div>
                                {form.birthdayMessagesEnabled && (
                                    <div className="ms-4 mb-3">
                                        <label className="form-label" htmlFor="sms-birthday-template">Birthday SMS template</label>
                                        <select id="sms-birthday-template" className="form-select"
                                            value={form.birthdayTemplateId}
                                            onChange={(event) => updateForm("birthdayTemplateId", event.target.value)}>
                                            <option value="">Default birthday message</option>
                                            {form.birthdayTemplateId && !templates.some((template) => String(template.id) === String(form.birthdayTemplateId)) &&
                                                <option value={form.birthdayTemplateId}>Selected template unavailable</option>}
                                            {templates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
                                        </select>
                                        <div className="form-text">Placeholders: [first_name], [middle_name], [last_name], [event_date] (birthday).</div>
                                    </div>
                                )}
                                <div className="form-check form-switch mb-2">
                                    <input
                                        id="sms-policy-expiry"
                                        className="form-check-input"
                                        type="checkbox"
                                        role="switch"
                                        checked={form.policyExpiryRemindersEnabled}
                                        onChange={(event) => updateForm("policyExpiryRemindersEnabled", event.target.checked)}
                                    />
                                    <label className="form-check-label" htmlFor="sms-policy-expiry">
                                        Send policy expiry reminders
                                    </label>
                                </div>
                                {form.policyExpiryRemindersEnabled && (
                                    <div className="ms-4 mb-3">
                                        <label className="form-label" htmlFor="sms-expiry-template">Policy expiry SMS template</label>
                                        <select id="sms-expiry-template" className="form-select mb-2"
                                            value={form.policyExpiryTemplateId}
                                            onChange={(event) => updateForm("policyExpiryTemplateId", event.target.value)}>
                                            <option value="">Default policy expiry message</option>
                                            {form.policyExpiryTemplateId && !templates.some((template) => String(template.id) === String(form.policyExpiryTemplateId)) &&
                                                <option value={form.policyExpiryTemplateId}>Selected template unavailable</option>}
                                            {templates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
                                        </select>
                                        <div className="form-text mb-2">Placeholders: [first_name], [middle_name], [last_name], [policy_number], [event_date] (expiry date).</div>
                                        <label className="form-label" htmlFor="sms-expiry-days">Send before expiry</label>
                                        <div className="input-group">
                                            <input
                                                id="sms-expiry-days"
                                                className="form-control"
                                                type="number"
                                                min="1"
                                                max="365"
                                                value={form.policyExpiryDaysBefore}
                                                onChange={(event) => updateForm("policyExpiryDaysBefore", event.target.value)}
                                                required
                                            />
                                            <span className="input-group-text">days</span>
                                        </div>
                                    </div>
                                )}
                                <hr />
                                <div className="form-check form-switch mb-2">
                                    <input
                                        id="sms-low-credit"
                                        className="form-check-input"
                                        type="checkbox"
                                        role="switch"
                                        checked={form.lowCreditAlertsEnabled}
                                        onChange={(event) => updateForm("lowCreditAlertsEnabled", event.target.checked)}
                                    />
                                    <label className="form-check-label" htmlFor="sms-low-credit">
                                        Alert me when SMS credits are low
                                    </label>
                                </div>
                                {form.lowCreditAlertsEnabled && (
                                    <div className="ms-4">
                                        <div className="row g-3">
                                            <div className="col-md-6">
                                                <label className="form-label" htmlFor="sms-credit-threshold">Alert below</label>
                                                <div className="input-group">
                                                    <input
                                                        id="sms-credit-threshold"
                                                        className="form-control"
                                                        type="number"
                                                        min="1"
                                                        max="10000000"
                                                        value={form.lowCreditThreshold}
                                                        onChange={(event) => updateForm("lowCreditThreshold", event.target.value)}
                                                        required
                                                    />
                                                    <span className="input-group-text">credits</span>
                                                </div>
                                            </div>
                                            <div className="col-md-6">
                                                <label className="form-label" htmlFor="sms-credit-phone">Send alert to</label>
                                                <input
                                                    id="sms-credit-phone"
                                                    className="form-control"
                                                    type="tel"
                                                    autoComplete="tel"
                                                    placeholder="+254700000000"
                                                    pattern="^\+[1-9][0-9]{7,14}$"
                                                    maxLength={20}
                                                    value={form.creditAlertPhone}
                                                    onChange={(event) => updateForm("creditAlertPhone", event.target.value)}
                                                    required
                                                />
                                                <div className="form-text">Include the country code, e.g. +254700000000.</div>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                    <div className="col-xl-7">
                        <div className="card">
                            <div className="card-body">
                                <h6 className="tc-card-header">Message history</h6>
                                <hr />
                                <div className="form-check form-switch mb-3">
                                    <input
                                        id="sms-retain-indefinitely"
                                        className="form-check-input"
                                        type="checkbox"
                                        role="switch"
                                        checked={form.retainIndefinitely}
                                        onChange={(event) => updateForm("retainIndefinitely", event.target.checked)}
                                    />
                                    <label className="form-check-label" htmlFor="sms-retain-indefinitely">
                                        Keep sent message history indefinitely
                                    </label>
                                </div>
                                {!form.retainIndefinitely && (
                                    <div className="row">
                                        <div className="col-md-7">
                                            <label className="form-label" htmlFor="sms-retention-days">
                                                Delete sent messages after
                                            </label>
                                            <div className="input-group">
                                                <input
                                                    id="sms-retention-days"
                                                    className="form-control"
                                                    type="number"
                                                    min="1"
                                                    max="3650"
                                                    value={form.retentionDays}
                                                    onChange={(event) => updateForm("retentionDays", event.target.value)}
                                                    required
                                                />
                                                <span className="input-group-text">days</span>
                                            </div>
                                        </div>
                                    </div>
                                )}
                                <div className="form-text mt-2">
                                    Retention controls how long sent-message records are kept for reference.
                                </div>
                            </div>
                        </div>
                    </div>
                    <div className="col-12 d-flex flex-wrap justify-content-between gap-2">
                        <div className="d-flex gap-2">
                            <button className="btn btn-primary" type="submit" disabled={saving || !templatesLoaded}>
                                {saving ? "Saving…" : savedSettings ? "Save changes" : "Save SMS settings"}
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
                </div>
            </form>

            {showDeleteConfirmation && (
                <>
                    <div className="modal fade show d-block" role="dialog" tabIndex="-1" aria-modal="true"
                        aria-labelledby="delete-sms-settings-title">
                        <div className="modal-dialog modal-dialog-centered">
                            <div className="modal-content">
                                <div className="modal-header">
                                    <h2 className="modal-title fs-5" id="delete-sms-settings-title">Remove SMS settings?</h2>
                                    <button
                                        type="button"
                                        className="btn-close"
                                        aria-label="Close"
                                        disabled={deleting}
                                        onClick={() => setShowDeleteConfirmation(false)}
                                    />
                                </div>
                                <div className="modal-body">
                                    This removes the saved SMS preferences for your organization. You can create them again later.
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
