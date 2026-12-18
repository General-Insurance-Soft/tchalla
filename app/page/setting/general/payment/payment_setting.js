import Image from 'next/image';

export default function PaymentSetting() {
    return (
        <>
            <div style={{ marginTop: "10px" }} className="row">
                {/* Notification settings */}

                <div className="col-xl-6">
                    <div className="card">
                        <div className="card-body">
                            <h6 className="tc-card-header">Notifications</h6>
                            <hr />
                            <form>
                                <div className="row mb-3">
                                    <label htmlFor="#" className="col-sm-9 col-form-label">Send SMS to client when payments are received?</label>
                                    <div className="col-sm-3">
                                        <div className="form-check">
                                            <input className="form-check-input" type="checkbox" id="sendPaymentSms" />
                                        </div>

                                    </div>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
                {/* end Notification settings */}
            </div>

            {/* Receipt template settings */}
            
            {/* End receipt template settings */}

        </>
    );
}
