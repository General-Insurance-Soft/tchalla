'use client'

import { useEffect, useState } from 'react';
import BarChart from '../lib/components/chart/bar_chart/bar-chart';
import PieChart from '../lib/components/chart/pie_chart/pie-chart';
import withAuth from '../lib/service/with_auth';
import { fetchDashboardReport } from '../lib/service/reporting';

const PERIOD_OPTIONS = [
  { value: "today", label: "Today" },
  { value: "thisWeek", label: "This Week" },
  { value: "thisMonth", label: "This Month" },
  { value: "thisQuarter", label: "This Quarter" },
  { value: "thisYear", label: "This Year" },
  { value: "custom", label: "Custom Range" },
];

const toIsoDate = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const getPeriodRange = (period, customFrom, customTo) => {
  const now = new Date();
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (period === "thisWeek") {
    const daysSinceMonday = (from.getDay() + 6) % 7;
    from.setDate(from.getDate() - daysSinceMonday);
  } else if (period === "thisMonth") {
    from.setDate(1);
  } else if (period === "thisQuarter") {
    from.setMonth(Math.floor(from.getMonth() / 3) * 3, 1);
  } else if (period === "thisYear") {
    from.setMonth(0, 1);
  } else if (period === "custom") {
    return { from: customFrom, to: customTo };
  }
  const to = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return { from: toIsoDate(from), to: toIsoDate(to) };
};

const Page = () => {
  const [dashboard, setDashboard] = useState({
    metrics: {},
    policyTrend: [],
    customerTrend: [],
    customerRegions: [],
    recentPayments: [],
    recentActivity: [],
    topProducts: [],
  });
  const [period, setPeriod] = useState("thisMonth");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [dashboardError, setDashboardError] = useState("");
  const [dashboardLoading, setDashboardLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const range = getPeriodRange("thisMonth");
    fetchDashboardReport(range.from, range.to)
      .then((data) => {
        if (active) setDashboard(data);
      })
      .catch((error) => {
        if (active) setDashboardError(error.message);
      })
      .finally(() => {
        if (active) setDashboardLoading(false);
      });
    return () => { active = false; };
  }, []);

  const formatNumber = (value) => Number(value || 0).toLocaleString();
  const formatAmount = (value) => `Ksh ${Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

  const applyPeriod = async (selectedPeriod = period) => {
    const range = getPeriodRange(selectedPeriod, customFrom, customTo);
    if (!range.from || !range.to || range.from > range.to) {
      setDashboardError("Choose a valid date range.");
      return;
    }

    setDashboardLoading(true);
    setDashboardError("");
    try {
      const result = await fetchDashboardReport(range.from, range.to);
      setDashboard(result);
    } catch (error) {
      setDashboardError(error.message);
    } finally {
      setDashboardLoading(false);
    }
  };

  const periodLabel = PERIOD_OPTIONS.find((option) => option.value === period)?.label || "This Month";

  return (

    <>
      <div className="pagetitle">
        <h1>Dashboard</h1>
        <nav>
          <ol className="breadcrumb">
            <li className="breadcrumb-item"><a href="index.html">Home</a></li>
            <li className="breadcrumb-item active">Dashboard</li>
          </ol>
        </nav>
      </div>
      {/* <!-- End Page Title --> */}

      <section className="section dashboard">
        <div className="card">
          <div className="card-body d-flex flex-wrap align-items-end gap-3">
            <div>
              <label className="form-label" htmlFor="dashboard-period">Reporting period</label>
              <select
                id="dashboard-period"
                className="form-select"
                value={period}
                onChange={(event) => {
                  const nextPeriod = event.target.value;
                  setPeriod(nextPeriod);
                  if (nextPeriod !== "custom") applyPeriod(nextPeriod);
                }}
              >
                {PERIOD_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </div>
            {period === "custom" && (
              <>
                <div>
                  <label className="form-label" htmlFor="dashboard-from">From</label>
                  <input id="dashboard-from" className="form-control" type="date" value={customFrom} onChange={(event) => setCustomFrom(event.target.value)} />
                </div>
                <div>
                  <label className="form-label" htmlFor="dashboard-to">To</label>
                  <input id="dashboard-to" className="form-control" type="date" value={customTo} onChange={(event) => setCustomTo(event.target.value)} />
                </div>
                <button className="btn btn-primary" type="button" onClick={() => applyPeriod("custom")} disabled={dashboardLoading}>Apply range</button>
              </>
            )}
            {dashboardLoading && <div className="text-muted small" role="status">Updating dashboard...</div>}
            {dashboardError && <div className="alert alert-danger mb-0 py-2">{dashboardError}</div>}
          </div>
        </div>
        <div className="d-flex flex-wrap justify-content-between align-items-center mb-2">
          <h2 className="h4 mb-0">Agency performance</h2>
          <span className="text-muted small">Performance for {periodLabel}; active policies are as of today</span>
        </div>
        <div className="row">
          <div className="col-xxl-4 col-md-6">
            <div className="card info-card revenue-card">
              <div className="card-body">
                <h5 className="card-title">Total premium generated <span>| {periodLabel}</span></h5>
                <div className="d-flex align-items-center">
                  <div className="card-icon rounded-circle d-flex align-items-center justify-content-center">
                    <i className="bi bi-currency-exchange"></i>
                  </div>
                  <div className="ps-3">
                    <h6>{dashboardLoading ? "..." : formatAmount(dashboard.metrics?.totalPremium)}</h6>
                    <span className="text-muted small">Paid through recorded payment transactions</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div className="col-xxl-4 col-md-6">
            <div className="card info-card sales-card">
              <div className="card-body">
                <h5 className="card-title">Active policies <span>| Today</span></h5>
                <div className="d-flex align-items-center">
                  <div className="card-icon rounded-circle d-flex align-items-center justify-content-center">
                    <i className="bi bi-shield-check"></i>
                  </div>
                  <div className="ps-3">
                    <h6>{dashboardLoading ? "..." : formatNumber(dashboard.metrics?.activePolicies)}</h6>
                    <span className="text-muted small">Policies currently in force</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div className="col-xxl-4 col-md-6">
            <div className="card info-card customers-card">
              <div className="card-body">
                <h5 className="card-title">Proposals converted <span>| {periodLabel}</span></h5>
                <div className="d-flex align-items-center">
                  <div className="card-icon rounded-circle d-flex align-items-center justify-content-center">
                    <i className="bi bi-bar-chart-line"></i>
                  </div>
                  <div className="ps-3">
                    <h6>{dashboardLoading ? "..." : formatNumber(dashboard.metrics?.linkedProposals)}</h6>
                    <span className="text-muted small">Distinct proposals linked to policies</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="row">

          {/* <!-- Left side columns --> */}
          <div className="col-lg-8">
            <div className="row">

              {/* <!-- Sales Card --> */}
              <div className="col-xxl-4 col-md-6">
                <div className="card info-card sales-card">

                  <div className="card-body">
                    <h5 className="card-title">New Policies <span>| {periodLabel}</span></h5>

                    <div className="d-flex align-items-center">
                      <div className="card-icon rounded-circle d-flex align-items-center justify-content-center">
                        <i className="bi bi-cart"></i>
                      </div>
                      <div className="ps-3">
                        <h6>{dashboardLoading ? "..." : formatNumber(dashboard.metrics?.policies)}</h6>
                        <span className="text-muted small pt-2 ps-1">organization policies</span>

                      </div>
                    </div>
                  </div>

                </div>
              </div>
              {/* <!-- End Sales Card --> */}

              {/* <!-- Revenue Card --> */}
              <div className="col-xxl-4 col-md-6">
                <div className="card info-card revenue-card">

                  <div className="card-body">
                    <h5 className="card-title">SMS Sent <span>| {periodLabel}</span></h5>

                    <div className="d-flex align-items-center">
                      <div className="card-icon rounded-circle d-flex align-items-center justify-content-center">
                        <i className="bi bi-chat-dots"></i>
                      </div>
                      <div className="ps-3">
                        <h6>{dashboardLoading ? "..." : formatNumber(dashboard.metrics?.smsSent)}</h6>
                        <span className="text-muted small pt-2 ps-1">messages delivered</span>

                      </div>
                    </div>
                  </div>

                </div>
              </div>
              {/* <!-- End Revenue Card --> */}

              {/* <!-- Customers Card --> */}
              <div className="col-xxl-4 col-xl-12">

                <div className="card info-card customers-card">

                  <div className="card-body">
                    <h5 className="card-title">Customers <span>| {periodLabel}</span></h5>

                    <div className="d-flex align-items-center">
                      <div className="card-icon rounded-circle d-flex align-items-center justify-content-center">
                        <i className="bi bi-people"></i>
                      </div>
                      <div className="ps-3">
                        <h6>{dashboardLoading ? "..." : formatNumber(dashboard.metrics?.customers)}</h6>
                        <span className="text-muted small pt-2 ps-1">active customers</span>

                      </div>
                    </div>

                  </div>
                </div>

              </div>
              {/* <!-- End Customers Card --> */}

              <div className="col-12">
                <div className="card">
                  <div className="card-body">
                    <h5 className="card-title">Business alerts <span>| Current</span></h5>
                    <div className="row g-3">
                      <div className="col-md-6">
                        <div className="border rounded p-3 h-100">
                          <div className="d-flex justify-content-between align-items-start gap-2">
                            <div>
                              <div className="fw-semibold">Policies expiring soon</div>
                              <div className="text-muted small">Within the next 30 days</div>
                            </div>
                            <span className="badge bg-warning text-dark">
                              {dashboardLoading ? "..." : formatNumber(dashboard.metrics?.expiringIn30Days)}
                            </span>
                          </div>
                          <a className="small d-inline-block mt-2" href="/page/policy/manage">Review policies</a>
                        </div>
                      </div>
                      <div className="col-md-6">
                        <div className="border rounded p-3 h-100">
                          <div className="d-flex justify-content-between align-items-start gap-2">
                            <div>
                              <div className="fw-semibold">Pending claims</div>
                              <div className="text-muted small">Awaiting processing or follow-up</div>
                            </div>
                            <span className="badge bg-info text-dark">
                              {dashboardLoading ? "..." : formatNumber(dashboard.metrics?.pendingClaims)}
                            </span>
                          </div>
                          <a className="small d-inline-block mt-2" href="/page/claim/manage">Review claims</a>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* <!-- Recent Sales --> */}
              <div className="col-12">
                <div className="card recent-sales overflow-auto">
                  <div className="card-body">
                    <h5 className="card-title">Recent Payments <span>| {periodLabel}</span></h5>

                    <table className="table table-borderless">
                      <thead><tr><th>Reference</th><th>Mode</th><th>Amount</th><th>Date</th></tr></thead>
                      <tbody>
                        {dashboard.recentPayments.length ? dashboard.recentPayments.map((payment, index) => (
                          <tr key={payment.reference_number || index}>
                            <td>{payment.reference_number || "-"}</td>
                            <td>{payment.payment_mode || "-"}</td>
                            <td>{formatAmount(payment.amount)}</td>
                            <td>{String(payment.payment_date || "").substring(0, 10)}</td>
                          </tr>
                        )) : (
                          <tr><td colSpan="4" className="text-center text-muted py-4">
                            {dashboardLoading ? "Loading recent payments..." : "No recent payments"}
                          </td></tr>
                        )}
                      </tbody>
                    </table>

                  </div>

                </div>
              </div>
              {/* <!-- End Recent Sales --> */}

              {/* <!-- Top Selling --> */}
              <div className="col-12">
                <div className="card top-selling overflow-auto">
                  <div className="card-body pb-0">
                    <h5 className="card-title">Policies by count <span>| {periodLabel}</span></h5>

                    <table className="table table-borderless">
                      <thead>
                        <tr>
                          <th scope="col">Preview</th>
                          <th scope="col">Product</th>
                          <th scope="col">Price</th>
                          <th scope="col">Sold</th>
                          <th scope="col">Revenue</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dashboard.topProducts.length ? dashboard.topProducts.map((product, index) => (
                          <tr key={`${product.name}-${index}`}>
                            <th scope="row"><i style={{ fontSize: "30px" }} className="bi bi-shield-check"></i></th>
                            <td className="text-primary fw-bold">{product.name}</td>
                            <td>-</td>
                            <td className="fw-bold">{product.count}</td>
                            <td>-</td>
                          </tr>
                        )) : <tr><td colSpan="5" className="text-center text-muted">No policy activity</td></tr>}
                      </tbody>
                    </table>

                  </div>

                </div>
              </div>
              {/* <!-- End Top Selling --> */}

            </div>
          </div>
          {/* <!-- End Left side columns --> */}

          {/* <!-- Right side columns --> */}
          <div className="col-lg-4">

            {/* <!-- Recent Activity --> */}
            <div className="card">
              <div className="card-body">
                <h5 className="card-title">Recent Activity <span>| {periodLabel}</span></h5>

                <div className="activity">
                  {dashboard.recentActivity.length ? dashboard.recentActivity.map((item, index) => (
                    <div className="activity-item d-flex" key={`${item.title}-${index}`}>
                      <div className="activite-label">{String(item.time || "").substring(0, 10) || "Recent"}</div>
                      <i className="bi bi-circle-fill activity-badge text-primary align-self-start"></i>
                      <div className="activity-content">{item.title}</div>
                    </div>
                  )) : <div className="text-muted small">No recent activity</div>}
                </div>

              </div>
            </div>
            {/* <!-- End Recent Activity --> */}

            {/* <!-- Customer Distribution --> */}
            <div className="card">
              <div className="card-body pb-0">
                <h5 className="card-title">Customers by Region <span>| {periodLabel}</span></h5>

                <div id="budgetChart" style={{ minHeight: "400px" }} className="echart">

                  <PieChart data={dashboard.customerRegions} />

                </div>

              </div>
            </div>
            {/* <!-- End BCustomer Distribution --> */}

            {/* <!-- Customer years --> */}
            <div className="card">
              <div className="card-body pb-0">
                <h5 className="card-title">Customers Over Time <span>| {periodLabel}</span></h5>

                <BarChart data={dashboard.customerTrend} />

              </div>
            </div>
            {/* <!-- End Website Traffic --> */}

          </div>
          {/* <!-- End Right side columns --> */}

        </div>
      </section>
    </>
  );
}

export default withAuth(Page);