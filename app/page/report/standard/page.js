'use client'

import { useEffect, useState } from "react";
import Link from "next/link";
import BarChart from "../../../lib/components/chart/bar_chart/bar-chart";
import PieChart from "../../../lib/components/chart/pie_chart/pie-chart";
import withAuth from "../../../lib/service/with_auth";
import { exportRowsCsv, fetchDashboardReport, fetchStandardReport } from "../../../lib/service/reporting";

const REPORT_CATEGORIES = [
    {
        id: "overview",
        title: "Agency performance",
        description: "A quick view of collections, portfolio health and attention items.",
        icon: "bi-speedometer2",
        note: "Live organization-level counts and payment totals for the selected period.",
    },
    {
        id: "sales",
        title: "Sales & proposals",
        description: "Review proposal activity and the policies linked to proposals.",
        icon: "bi-funnel",
        report: "proposals",
        note: "Proposal stages, lost reasons and conversion time are not currently recorded.",
    },
    {
        id: "policies",
        title: "Policies & renewals",
        description: "Review policies due to expire and plan renewal follow-ups.",
        icon: "bi-shield-check",
        report: "renewals",
        note: "Renewals show policies expiring within 90 days; the selected dates filter by expiry date.",
    },
    {
        id: "financial",
        title: "Financial & commissions",
        description: "Track recorded payments and collections.",
        icon: "bi-cash-coin",
        report: "payments",
        note: "Payment transactions are available; commission and policy premium fields are not recorded.",
    },
    {
        id: "claims",
        title: "Claims",
        description: "Review claim statuses and identify claims needing follow-up.",
        icon: "bi-clipboard2-pulse",
        report: "claims",
        note: "Claim amounts and resolution dates are not available as structured report fields.",
    },
    {
        id: "customers",
        title: "Customers",
        description: "Explore registered customer records.",
        icon: "bi-people",
        report: "contacts",
        note: "Customer acquisition is available; retention and lifetime value need additional history.",
    },
    {
        id: "payments",
        title: "Payments & collections",
        description: "Inspect payment transactions by date and payment method.",
        icon: "bi-wallet2",
        report: "payments",
        note: "Collection totals include recorded payments within the selected period.",
    },
    {
        id: "products",
        title: "Products & insurers",
        description: "Review proposal records by product and insurer.",
        icon: "bi-building-check",
        report: "proposals",
        note: "Product and insurer comparisons are limited to the identifiers currently stored on proposals.",
    },
];

const PERIOD_OPTIONS = [
    { value: "today", label: "Today" },
    { value: "thisWeek", label: "This week" },
    { value: "thisMonth", label: "This month" },
    { value: "thisQuarter", label: "This quarter" },
    { value: "thisYear", label: "This year" },
    { value: "custom", label: "Custom range" },
    { value: "all", label: "All time" },
];

const toIsoDate = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const getPeriodRange = (period) => {
    if (period === "all") return { from: "", to: "" };

    const now = new Date();
    const from = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (period === "thisWeek") {
        from.setDate(from.getDate() - ((from.getDay() + 6) % 7));
    } else if (period === "thisMonth") {
        from.setDate(1);
    } else if (period === "thisQuarter") {
        from.setMonth(Math.floor(from.getMonth() / 3) * 3, 1);
    } else if (period === "thisYear") {
        from.setMonth(0, 1);
    }

    return { from: toIsoDate(from), to: toIsoDate(now) };
};

const groupRows = (rows, field, amountField) => {
    const groups = new Map();
    rows.forEach((row) => {
        const label = String(row[field] ?? "").trim() || "Not specified";
        const value = amountField ? Number(row[amountField] || 0) : 1;
        groups.set(label, (groups.get(label) || 0) + (Number.isFinite(value) ? value : 0));
    });
    return [...groups.entries()]
        .map(([name, value]) => ({ name, value }))
        .sort((left, right) => right.value - left.value)
        .slice(0, 8);
};

const uniqueFieldCount = (rows, field) => new Set(
    rows.map((row) => String(row[field] ?? "").trim()).filter(Boolean)
).size;

const getExpiryByMonth = (rows) => {
    const counts = new Map();
    rows.forEach((row) => {
        const expiry = String(row.end_date || row.endDate || "");
        const month = expiry.substring(0, 7);
        if (/^\d{4}-\d{2}$/.test(month)) counts.set(month, (counts.get(month) || 0) + 1);
    });
    return [...counts.entries()].sort(([left], [right]) => left.localeCompare(right))
        .map(([month, count]) => ({ month, count }));
};

const getReportSummary = (categoryId, rows) => {
    const total = rows.length;
    if (categoryId === "sales") {
        return [
            { label: "Proposals in result", value: total },
            { label: "Product types", value: uniqueFieldCount(rows, "policy_type_id") },
            { label: "Insurers represented", value: uniqueFieldCount(rows, "insurance_company_id") },
        ];
    }
    if (categoryId === "policies") {
        const today = new Date();
        const cutoff = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 30);
        const expiringSoon = rows.filter((row) => {
            const expiry = new Date(row.end_date || row.endDate);
            return !Number.isNaN(expiry.getTime()) && expiry >= today && expiry <= cutoff;
        }).length;
        return [
            { label: "Renewal records", value: total },
            { label: "Expiring within 30 days", value: expiringSoon },
            { label: "Customers represented", value: uniqueFieldCount(rows, "contact_id") },
        ];
    }
    if (categoryId === "financial" || categoryId === "payments") {
        const collected = rows.reduce((sum, row) => sum + (Number(row.amount) || 0), 0);
        return [
            { label: "Transactions in result", value: total },
            { label: "Amount in result", value: collected, amount: true },
            { label: "Average transaction", value: total ? collected / total : 0, amount: true },
        ];
    }
    if (categoryId === "claims") {
        const countStatus = (status) => rows.filter((row) => String(row.claim_status || "").toLowerCase() === status).length;
        return [
            { label: "Claims in result", value: total },
            { label: "Awaiting action", value: countStatus("new") },
            { label: "Approved / rejected", value: countStatus("approved") + countStatus("rejected") },
        ];
    }
    if (categoryId === "customers") {
        return [
            { label: "Customers in result", value: total },
            { label: "Customer segments", value: uniqueFieldCount(rows, "gender") },
            { label: "Records with email", value: rows.filter((row) => row.email || row.email_address).length },
        ];
    }
    if (categoryId === "products") {
        return [
            { label: "Proposal records", value: total },
            { label: "Product types", value: uniqueFieldCount(rows, "policy_type_id") },
            { label: "Insurers represented", value: uniqueFieldCount(rows, "insurance_company_id") },
        ];
    }
    return [];
};

const getReportChart = (categoryId, rows, regions = []) => {
    if (categoryId === "overview") {
        return { type: "pie", title: "Customer distribution by region", data: regions };
    }
    if (categoryId === "sales") {
        return { type: "bar", title: "Proposals by product type", data: groupRows(rows, "policy_type_id").map(({ name, value }) => ({ month: name, count: value })) };
    }
    if (categoryId === "policies") {
        return { type: "bar", title: "Renewals by expiry month", data: getExpiryByMonth(rows) };
    }
    if (categoryId === "financial" || categoryId === "payments") {
        return { type: "bar", title: "Amount collected by payment method", data: groupRows(rows, "payment_mode", "amount").map(({ name, value }) => ({ month: name, count: value })), prefix: "KES " };
    }
    if (categoryId === "claims") {
        return { type: "pie", title: "Claims by status", data: groupRows(rows, "claim_status").map(({ name, value }) => ({ name, value })) };
    }
    if (categoryId === "customers") {
        return { type: "pie", title: "Customers by gender", data: groupRows(rows, "gender").map(({ name, value }) => ({ name, value })) };
    }
    if (categoryId === "products") {
        return { type: "pie", title: "Proposals by insurer", data: groupRows(rows, "insurance_company_id").map(({ name, value }) => ({ name, value })) };
    }
    return { type: "none", title: "", data: [] };
};

const Page = () => {
    const initialRange = getPeriodRange("thisMonth");
    const [categoryId, setCategoryId] = useState("overview");
    const [period, setPeriod] = useState("thisMonth");
    const [from, setFrom] = useState(initialRange.from);
    const [to, setTo] = useState(initialRange.to);
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const activeCategory = REPORT_CATEGORIES.find((category) => category.id === categoryId) || REPORT_CATEGORIES[0];
    const rows = data?.rows || [];
    const columns = data?.columns || [];
    const metrics = data?.metrics || {};
    const reportSummary = getReportSummary(categoryId, rows);
    const reportChart = getReportChart(categoryId, rows, data?.customerRegions || []);

    const runReport = async (targetCategoryId = categoryId, start = from, end = to) => {
        if (start && end && start > end) {
            setError("The start date must be on or before the end date.");
            return;
        }

        setLoading(true);
        setError("");
        try {
            const category = REPORT_CATEGORIES.find((item) => item.id === targetCategoryId) || REPORT_CATEGORIES[0];
            const reportData = targetCategoryId === "overview"
                ? await fetchDashboardReport(start, end)
                : await fetchStandardReport(category.report, start, end);
            setData(reportData);
        } catch (requestError) {
            setError(requestError.message);
            setData(null);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        runReport("overview", initialRange.from, initialRange.to);
    }, []);

    const selectPeriod = (value) => {
        setPeriod(value);
        if (value !== "custom") {
            const range = getPeriodRange(value);
            setFrom(range.from);
            setTo(range.to);
        }
    };

    const selectCategory = (category) => {
        setCategoryId(category.id);
        runReport(category.id);
    };

    const formatAmount = (value) => `KES ${Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
    const formatNumber = (value) => Number(value || 0).toLocaleString();
    const formatValue = (value) => {
        if (value === null || value === undefined || value === "") return "-";
        if (typeof value === "object") return JSON.stringify(value);
        return String(value);
    };

    return (
        <section className="section">
            <div className="pagetitle">
                <h1>Reports &amp; Analytics</h1>
                <nav>
                    <ol className="breadcrumb">
                        <li className="breadcrumb-item active">Reports &amp; Analytics</li>
                    </ol>
                </nav>
            </div>

            <div className="card border-0 shadow-sm bg-primary text-white mb-4">
                <div className="card-body d-flex flex-wrap justify-content-between align-items-center gap-3 p-4">
                    <div>
                        <h2 className="h4 mb-1">Understand performance. Find the next action.</h2>
                        <p className="mb-0 opacity-75">Explore your agency across sales, policies, claims, customers and collections.</p>
                    </div>
                    <Link className="btn btn-light text-primary fw-semibold" href="/page/report/adhoc">
                        <i className="bi bi-plus-lg me-2" aria-hidden="true"></i>
                        Build a custom report
                    </Link>
                </div>
            </div>

            <div className="card shadow-sm mb-4">
                <div className="card-body">
                    <div className="row g-3 align-items-end">
                        <div className="col-md-3 col-lg-2">
                            <label className="form-label" htmlFor="report-period">Reporting period</label>
                            <select id="report-period" className="form-select" value={period} onChange={(event) => selectPeriod(event.target.value)}>
                                {PERIOD_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                            </select>
                        </div>
                        <div className="col-md-3 col-lg-2">
                            <label className="form-label" htmlFor="report-from">From</label>
                            <input id="report-from" className="form-control" type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
                        </div>
                        <div className="col-md-3 col-lg-2">
                            <label className="form-label" htmlFor="report-to">To</label>
                            <input id="report-to" className="form-control" type="date" value={to} onChange={(event) => setTo(event.target.value)} />
                        </div>
                        <div className="col-md-auto">
                            <button className="btn btn-primary" type="button" onClick={() => runReport()} disabled={loading}>
                                <i className="bi bi-funnel me-2" aria-hidden="true"></i>
                                {loading ? "Updating..." : "Apply filters"}
                            </button>
                        </div>
                        {loading && <div className="col-md-auto text-muted small" role="status">Refreshing report data...</div>}
                    </div>
                    {error && <div className="alert alert-danger mt-3 mb-0">{error}</div>}
                </div>
            </div>

            <div className="d-flex flex-wrap justify-content-between align-items-end mb-3">
                <div>
                    <h2 className="h5 mb-1">Explore reports</h2>
                    <p className="text-muted small mb-0">Choose an area to see its key indicators, available records and next steps.</p>
                </div>
                <button className="btn btn-sm btn-outline-secondary mt-2" type="button" onClick={() => exportRowsCsv(rows, `${categoryId}-report.csv`)} disabled={categoryId === "overview" || !rows.length}>
                    <i className="bi bi-download me-2" aria-hidden="true"></i>Export current report
                </button>
            </div>

            <div className="row g-3 mb-4">
                {REPORT_CATEGORIES.map((category) => (
                    <div className="col-sm-6 col-xl-3" key={category.id}>
                        <button
                            type="button"
                            className={`card h-100 w-100 text-start shadow-sm ${categoryId === category.id ? "border-primary border-2" : "border"}`}
                            onClick={() => selectCategory(category)}
                            aria-pressed={categoryId === category.id}
                        >
                            <span className="card-body">
                                <span className="d-flex justify-content-between align-items-start mb-3">
                                    <span className={`rounded-circle d-inline-flex align-items-center justify-content-center ${categoryId === category.id ? "bg-primary text-white" : "bg-light text-primary"}`} style={{ width: 42, height: 42 }}>
                                        <i className={`bi ${category.icon}`} aria-hidden="true"></i>
                                    </span>
                                    <i className={`bi ${categoryId === category.id ? "bi-arrow-up-right-circle-fill text-primary" : "bi-arrow-up-right text-muted"}`} aria-hidden="true"></i>
                                </span>
                                <span className="d-block fw-semibold text-dark mb-1">{category.title}</span>
                                <span className="d-block small text-muted">{category.description}</span>
                            </span>
                        </button>
                    </div>
                ))}
            </div>

            <div className="card shadow-sm">
                <div className="card-header bg-white d-flex flex-wrap justify-content-between align-items-center gap-2 py-3">
                    <div className="d-flex align-items-center gap-3">
                        <span className="rounded-circle bg-light text-primary d-inline-flex align-items-center justify-content-center" style={{ width: 42, height: 42 }}>
                            <i className={`bi ${activeCategory.icon}`} aria-hidden="true"></i>
                        </span>
                        <div>
                            <h2 className="h5 mb-1">{activeCategory.title}</h2>
                            <div className="small text-muted">{activeCategory.description}</div>
                        </div>
                    </div>
                    {categoryId !== "overview" && <span className="badge bg-light text-dark border">Standard report</span>}
                </div>
                <div className="card-body p-4">
                    {categoryId === "overview" ? (
                        <>
                            <div className="row g-3 mb-4">
                                <div className="col-sm-6 col-xl-3">
                                    <div className="border rounded p-3 h-100">
                                        <div className="small text-muted mb-2">Payments collected</div>
                                        <div className="h4 mb-0">{loading ? "..." : data ? formatAmount(metrics.totalPremium) : "N/A"}</div>
                                        <div className="small text-muted mt-2">Recorded payments in the selected period</div>
                                    </div>
                                </div>
                                <div className="col-sm-6 col-xl-3">
                                    <div className="border rounded p-3 h-100">
                                        <div className="small text-muted mb-2">Active policies</div>
                                        <div className="h4 mb-0">{loading ? "..." : data ? formatNumber(metrics.activePolicies) : "N/A"}</div>
                                        <div className="small text-muted mt-2">In force today</div>
                                    </div>
                                </div>
                                <div className="col-sm-6 col-xl-3">
                                    <div className="border rounded p-3 h-100">
                                        <div className="small text-muted mb-2">Proposals linked to policies</div>
                                        <div className="h4 mb-0">{loading ? "..." : data ? formatNumber(metrics.linkedProposals) : "N/A"}</div>
                                        <div className="small text-muted mt-2">Distinct proposals in the selected period</div>
                                    </div>
                                </div>
                                <div className="col-sm-6 col-xl-3">
                                    <div className="border rounded p-3 h-100">
                                        <div className="small text-muted mb-2">Pending claims</div>
                                        <div className="h4 mb-0">{loading ? "..." : data ? formatNumber(metrics.pendingClaims) : "N/A"}</div>
                                        <div className="small text-muted mt-2">Claims marked New</div>
                                    </div>
                                </div>
                            </div>
                            <h3 className="h6 mb-3">Recommended follow-ups</h3>
                            <div className="row g-3">
                                <div className="col-md-6">
                                    <div className="d-flex gap-3 border rounded p-3 h-100">
                                        <span className="text-warning fs-4"><i className="bi bi-calendar2-week" aria-hidden="true"></i></span>
                                        <div>
                                            <div className="fw-semibold">Prepare for upcoming renewals</div>
                                            <div className="small text-muted">{loading ? "Checking policy dates..." : data ? `${formatNumber(metrics.expiringIn30Days)} policies expire within 30 days.` : "Policy data is unavailable."}</div>
                                            <Link className="small d-inline-block mt-2" href="/page/policy/manage">Review policies</Link>
                                        </div>
                                    </div>
                                </div>
                                <div className="col-md-6">
                                    <div className="d-flex gap-3 border rounded p-3 h-100">
                                        <span className="text-info fs-4"><i className="bi bi-clipboard2-pulse" aria-hidden="true"></i></span>
                                        <div>
                                            <div className="fw-semibold">Review claims awaiting action</div>
                                            <div className="small text-muted">{loading ? "Checking claim statuses..." : data ? `${formatNumber(metrics.pendingClaims)} claims are marked New.` : "Claim data is unavailable."}</div>
                                            <Link className="small d-inline-block mt-2" href="/page/claim/manage">Review claims</Link>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div className="row g-3 mt-1">
                                <div className="col-12">
                                    <div className="border rounded p-3">
                                        <h3 className="h6 mb-2">Customer distribution by region</h3>
                                        {data?.customerRegions?.length
                                            ? <PieChart data={data.customerRegions} height={320} />
                                            : <div className="text-muted small py-4">No regional customer data is available for this period.</div>}
                                    </div>
                                </div>
                            </div>
                        </>
                    ) : (
                        <>
                            <div className="alert alert-light border d-flex gap-2 align-items-start">
                                <i className="bi bi-info-circle text-primary mt-1" aria-hidden="true"></i>
                                <div>
                                    <div className="small">{activeCategory.note}</div>
                                    <div className="small text-muted mt-1">Summary statistics and charts use the records returned below (up to 500; policy, proposal and claim registers may show only the latest record per customer).</div>
                                </div>
                            </div>
                            {loading ? (
                                <div className="text-center py-5"><div className="spinner-border text-primary" role="status"><span className="visually-hidden">Loading report...</span></div></div>
                            ) : error ? (
                                <div className="text-center text-muted py-4">Report data could not be loaded.</div>
                            ) : (
                                <>
                                    <div className="row g-3 mb-4">
                                        {reportSummary.map((item) => (
                                            <div className="col-sm-6 col-xl-4" key={item.label}>
                                                <div className="border rounded p-3 h-100">
                                                    <div className="small text-muted mb-2">{item.label}</div>
                                                    <div className="h5 mb-0">{item.amount ? formatAmount(item.value) : formatNumber(item.value)}</div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                    <div className="border rounded p-3 mb-4">
                                        <h3 className="h6 mb-3">{reportChart.title}</h3>
                                        {reportChart.data.length ? (
                                            reportChart.type === "pie"
                                                ? <PieChart data={reportChart.data} height={320} />
                                                : <BarChart
                                                    data={reportChart.data}
                                                    labelField="month"
                                                    valueField="count"
                                                    seriesName={reportChart.prefix ? "Amount" : "Records"}
                                                    valuePrefix={reportChart.prefix || ""}
                                                    height={320}
                                                />
                                        ) : <div className="text-muted small py-4">There is not enough categorized data to chart this report.</div>}
                                    </div>
                                    <div className="d-flex justify-content-between align-items-center mb-2">
                                        <span className="small text-muted">{formatNumber(data?.total)} records returned</span>
                                        <span className="small text-muted">{period === "all" ? "All time" : `${from || "Any date"} to ${to || "today"}`}</span>
                                    </div>
                                    <div className="table-responsive">
                                        <table className="table table-hover align-middle mb-0">
                                            <thead className="table-light">
                                                <tr>{columns.slice(0, 8).map((column) => <th key={column}>{column.replaceAll("_", " ")}</th>)}</tr>
                                            </thead>
                                            <tbody>
                                                {rows.length ? rows.map((row, index) => (
                                                    <tr key={index}>{columns.slice(0, 8).map((column) => <td key={column}>{formatValue(row[column])}</td>)}</tr>
                                                )) : <tr><td colSpan={Math.max(columns.length, 1)} className="text-center text-muted py-5">No records found for this report and period.</td></tr>}
                                            </tbody>
                                        </table>
                                    </div>
                                </>
                            )}
                        </>
                    )}
                </div>
            </div>
        </section>
    );
}

export default withAuth(Page);
