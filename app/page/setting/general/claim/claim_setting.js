'use client'

import React from "react";
import GeneralSettingsForm from "../general_settings_form";

const defaults = {
    remindersEnabled: false,
    reminderAfterDays: 7,
    retentionDays: 90
};

export default function ClaimSetting() {
    return (
        <GeneralSettingsForm section="claim" title="Claim settings" defaults={defaults}>
            {({ form, setValue }) => (
                <div className="row g-3">
                    <div className="col-xl-6">
                        <div className="card h-100">
                            <div className="card-body">
                                <h6 className="tc-card-header">Open claim reminders</h6>
                                <hr />
                                <div className="form-check form-switch mb-3">
                                    <input
                                        id="claim-reminders-enabled"
                                        className="form-check-input"
                                        type="checkbox"
                                        role="switch"
                                        checked={form.remindersEnabled}
                                        onChange={(event) => setValue("remindersEnabled", event.target.checked)}
                                    />
                                    <label className="form-check-label" htmlFor="claim-reminders-enabled">
                                        Remind me about claims that are still open
                                    </label>
                                </div>
                                {form.remindersEnabled && (
                                    <div className="col-md-7">
                                        <label className="form-label" htmlFor="claim-reminder-days">After</label>
                                        <div className="input-group">
                                            <input
                                                id="claim-reminder-days"
                                                className="form-control"
                                                type="number"
                                                min="1"
                                                max="3650"
                                                value={form.reminderAfterDays}
                                                onChange={(event) => setValue("reminderAfterDays", event.target.value)}
                                                required
                                            />
                                            <span className="input-group-text">days open</span>
                                        </div>
                                    </div>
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
                                        id="claim-retain-indefinitely"
                                        className="form-check-input"
                                        type="checkbox"
                                        role="switch"
                                        checked={form.retentionDays == null}
                                        onChange={(event) => setValue("retentionDays", event.target.checked ? null : 90)}
                                    />
                                    <label className="form-check-label" htmlFor="claim-retain-indefinitely">
                                        Keep attached claim files indefinitely
                                    </label>
                                </div>
                                {form.retentionDays != null && (
                                    <div className="col-md-7">
                                        <label className="form-label" htmlFor="claim-retention-days">Delete files after</label>
                                        <div className="input-group">
                                            <input
                                                id="claim-retention-days"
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
