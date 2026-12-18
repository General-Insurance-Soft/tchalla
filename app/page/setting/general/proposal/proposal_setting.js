'use client'

import React from "react";
import GeneralSettingsForm from "../general_settings_form";

const defaults = { retentionDays: 90 };

export default function ProposalSetting() {
    return (
        <GeneralSettingsForm section="proposal" title="Proposal settings" defaults={defaults}>
            {({ form, setValue }) => (
                <div className="row g-3">
                    <div className="col-xl-6">
                        <div className="card h-100">
                            <div className="card-body">
                                <h6 className="tc-card-header">File storage</h6>
                                <hr />
                                <div className="form-check form-switch mb-3">
                                    <input
                                        id="proposal-retain-indefinitely"
                                        className="form-check-input"
                                        type="checkbox"
                                        role="switch"
                                        checked={form.retentionDays == null}
                                        onChange={(event) => setValue("retentionDays", event.target.checked ? null : 90)}
                                    />
                                    <label className="form-check-label" htmlFor="proposal-retain-indefinitely">
                                        Keep attached proposal files indefinitely
                                    </label>
                                </div>
                                {form.retentionDays != null && (
                                    <div className="col-md-7">
                                        <label className="form-label" htmlFor="proposal-retention-days">
                                            Delete files after
                                        </label>
                                        <div className="input-group">
                                            <input
                                                id="proposal-retention-days"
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
