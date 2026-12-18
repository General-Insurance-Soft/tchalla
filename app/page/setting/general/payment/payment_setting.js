'use client'

import React from "react";
import GeneralSettingsForm from "../general_settings_form";

const defaults = { paymentReceivedSmsEnabled: false };

export default function PaymentSetting() {
    return (
        <GeneralSettingsForm section="payment" title="Payment settings" defaults={defaults}>
            {({ form, setValue }) => (
                <div className="row g-3">
                    <div className="col-xl-6">
                        <div className="card h-100">
                            <div className="card-body">
                                <h6 className="tc-card-header">Payment notifications</h6>
                                <hr />
                                <div className="form-check form-switch">
                                    <input
                                        id="payment-received-sms"
                                        className="form-check-input"
                                        type="checkbox"
                                        role="switch"
                                        checked={form.paymentReceivedSmsEnabled}
                                        onChange={(event) => setValue("paymentReceivedSmsEnabled", event.target.checked)}
                                    />
                                    <label className="form-check-label" htmlFor="payment-received-sms">
                                        Send an SMS to the client when a payment is received
                                    </label>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </GeneralSettingsForm>
    );
}
