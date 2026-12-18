'use client'

import React from "react";
import GeneralSettingsForm from "../general_settings_form";

const defaults = {
    expiryRemindersEnabled: false,
    firstAlertDaysBefore: 30,
    reminderIntervalDays: 7,
    maximumAlerts: 3,
    smsEnabled: false,
    retentionDays: 90
};

export default function PolicySetting() {
    return (
        <GeneralSettingsForm section="policy" title="Policy settings" defaults={defaults}>
            {({ form, setValue }) => (
                <div className="row g-3">
                    <div className="col-xl-6">
                        <div className="card h-100">
                            <div className="card-body">
                                <h6 className="tc-card-header">Expiry reminders</h6>
                                <hr />
                                <div className="form-check form-switch mb-3">
                                    <input
                                        id="policy-expiry-reminders"
                                        className="form-check-input"
                                        type="checkbox"
                                        role="switch"
                                        checked={form.expiryRemindersEnabled}
                                        onChange={(event) => setValue("expiryRemindersEnabled", event.target.checked)}
                                    />
                                    <label className="form-check-label" htmlFor="policy-expiry-reminders">
                                        Send policy expiry reminders
                                    </label>
                                </div>
                                {form.expiryRemindersEnabled && (
                                    <>
                                        <div className="row g-3 mb-3">
                                            <div className="col-md-4">
                                                <label className="form-label" htmlFor="policy-first-alert">First reminder</label>
                                                <div className="input-group">
                                                    <input
                                                        id="policy-first-alert"
                                                        className="form-control"
                                                        type="number"
                                                        min="1"
                                                        max="365"
                                                        value={form.firstAlertDaysBefore}
                                                        onChange={(event) => setValue("firstAlertDaysBefore", event.target.value)}
                                                        required
                                                    />
                                                    <span className="input-group-text">days before</span>
                                                </div>
                                            </div>
                                            <div className="col-md-4">
                                                <label className="form-label" htmlFor="policy-reminder-interval">Repeat every</label>
                                                <div className="input-group">
                                                    <input
                                                        id="policy-reminder-interval"
                                                        className="form-control"
                                                        type="number"
                                                        min="1"
                                                        max="365"
                                                        value={form.reminderIntervalDays}
                                                        onChange={(event) => setValue("reminderIntervalDays", event.target.value)}
                                                        required
                                                    />
                                                    <span className="input-group-text">days</span>
                                                </div>
                                            </div>
                                            <div className="col-md-4">
                                                <label className="form-label" htmlFor="policy-max-reminders">Max reminders</label>
                                                <input
                                                    id="policy-max-reminders"
                                                    className="form-control"
                                                    type="number"
                                                    min="1"
                                                    max="100"
                                                    value={form.maximumAlerts}
                                                    onChange={(event) => setValue("maximumAlerts", event.target.value)}
                                                    required
                                                />
                                            </div>
                                        </div>
                                        <div className="form-check form-switch">
                                            <input
                                                id="policy-reminder-sms"
                                                className="form-check-input"
                                                type="checkbox"
                                                role="switch"
                                                checked={form.smsEnabled}
                                                onChange={(event) => setValue("smsEnabled", event.target.checked)}
                                            />
                                            <label className="form-check-label" htmlFor="policy-reminder-sms">
                                                Send reminders by SMS
                                            </label>
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                    <div className="col-xl-6">
                        <div className="card h-100">
                            <div className="card-body">
                                <h6 className="tc-card-header">File storage</h6>
                                <hr />
                                <div className="form-check form-switch mb-3">
                                    <input
                                        id="policy-retain-indefinitely"
                                        className="form-check-input"
                                        type="checkbox"
                                        role="switch"
                                        checked={form.retentionDays == null}
                                        onChange={(event) => setValue("retentionDays", event.target.checked ? null : 90)}
                                    />
                                    <label className="form-check-label" htmlFor="policy-retain-indefinitely">
                                        Keep attached policy files indefinitely
                                    </label>
                                </div>
                                {form.retentionDays != null && (
                                    <div className="col-md-7">
                                        <label className="form-label" htmlFor="policy-retention-days">Delete files after</label>
                                        <div className="input-group">
                                            <input
                                                id="policy-retention-days"
                                                className="form-control"
                                                type="number"
                                                min="1"
                                                max="3650"
                                                value={form.retentionDays}
                                                onChange={(event) => setValue("retentionDays", event.target.value)}
                                                required
                                            />
                                            <span className="input-group-text">days</span>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </GeneralSettingsForm>
    );
}
