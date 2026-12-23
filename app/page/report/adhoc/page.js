'use client'

import { useState } from "react";
import Link from "next/link";
import withAuth from "../../../lib/service/with_auth";
import { exportRowsCsv, fetchAdhocReport } from "../../../lib/service/reporting";

const Page = () => {
    const [definition, setDefinition] = useState({
        dataset: "policies",
        dimension: "policy_number",
        measure: "count",
        from: "",
        to: "",
    });
    const [data, setData] = useState({ rows: [], columns: [], total: 0 });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const run = async () => {
        setLoading(true);
        setError("");
        try {
            setData(await fetchAdhocReport(definition));
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const dimensionOptions = {
        policies: ["policy_number", "certificate_number", "company_id", "contact_id"],
        proposals: ["reference_number", "insurance_company_id", "policy_type_id", "company_id"],
        claims: ["claim_status", "claim_number", "policy_number", "payment_method"],
        payments: ["payment_mode", "payment_date", "policy_id", "contact_id"],
        contacts: ["gender", "organization_id", "phone"],
    };

    const changeDataset = (dataset) => {
        setDefinition((current) => ({
            ...current,
            dataset,
            dimension: dimensionOptions[dataset][0],
        }));
    };

    return (
        <section className="section">
            <div className="pagetitle">
                <h1>Custom report builder</h1>
                <nav><ol className="breadcrumb"><li className="breadcrumb-item"><Link href="/page/report/standard">Reports &amp; Analytics</Link></li><li className="breadcrumb-item active">Custom report</li></ol></nav>
            </div>

            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                <p className="text-muted mb-0">Choose a dataset, group it by a useful business dimension, and export the results.</p>
                <Link className="btn btn-outline-primary" href="/page/report/standard">
                    <i className="bi bi-arrow-left me-2" aria-hidden="true"></i>Back to reports
                </Link>
            </div>

            <div className="card">
                <div className="card-body">
                    <div className="row g-3 pt-3">
                        <div className="col-md-3">
                            <label className="form-label">Dataset</label>
                            <select className="form-select" value={definition.dataset} onChange={(event) => changeDataset(event.target.value)}>
                                <option value="policies">Policies</option>
                                <option value="proposals">Proposals</option>
                                <option value="claims">Claims</option>
                                <option value="payments">Payments</option>
                                <option value="contacts">Customers</option>
                            </select>
                        </div>
                        <div className="col-md-3">
                            <label className="form-label">Group by</label>
                            <select className="form-label form-select" value={definition.dimension} onChange={(event) => setDefinition({ ...definition, dimension: event.target.value })}>
                                {dimensionOptions[definition.dataset].map((dimension) => <option key={dimension} value={dimension}>{dimension.replaceAll("_", " ")}</option>)}
                            </select>
                        </div>
                        <div className="col-md-2">
                            <label className="form-label">Measure</label>
                            <select className="form-select" value={definition.measure} onChange={(event) => setDefinition({ ...definition, measure: event.target.value })}>
                                <option value="count">Count</option>
                                {definition.dataset === "payments" && <option value="amount">Payment amount</option>}
                            </select>
                        </div>
                        <div className="col-md-2"><label className="form-label">From</label><input className="form-control" type="date" value={definition.from} onChange={(event) => setDefinition({ ...definition, from: event.target.value })} /></div>
                        <div className="col-md-2"><label className="form-label">To</label><input className="form-control" type="date" value={definition.to} onChange={(event) => setDefinition({ ...definition, to: event.target.value })} /></div>
                        <div className="col-12 d-flex gap-2">
                            <button className="btn btn-primary" type="button" onClick={run} disabled={loading}>{loading ? "Running..." : "Run report"}</button>
                            <button className="btn btn-outline-secondary" type="button" onClick={() => exportRowsCsv(data.rows, "adhoc-report.csv")} disabled={!data.rows.length}>Export CSV</button>
                        </div>
                    </div>

                    {error && <div className="alert alert-danger mt-3 mb-0">{error}</div>}
                    <div className="table-responsive mt-4">
                        <table className="table table-striped align-middle">
                            <thead><tr>{data.columns.map((column) => <th key={column}>{column.replaceAll("_", " ")}</th>)}</tr></thead>
                            <tbody>
                                {data.rows.length ? data.rows.map((row, index) => (
                                    <tr key={index}>{data.columns.map((column) => <td key={column}>{row[column]}</td>)}</tr>
                                )) : <tr><td colSpan={Math.max(data.columns.length, 1)} className="text-center text-muted py-4">Configure the report and run it to preview results</td></tr>}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </section>
    );
}


export default withAuth(Page);