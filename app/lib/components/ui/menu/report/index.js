'use client'

import Link from 'next/link'

export default function ReportMenu() {
    return (
        <li className="nav-item">
            <Link className="nav-link" href="/page/report/standard">
                <i className="bi bi-file-earmark-bar-graph"></i><span>Reports &amp; Analytics</span>
            </Link>
        </li>
    );
}