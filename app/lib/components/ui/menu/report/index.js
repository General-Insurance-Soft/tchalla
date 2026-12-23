'use client'

import Link from 'next/link'

export default function ReportMenu() {
    return (
        // <li className="nav-item">
        //     <Link className="nav-link" href="/page/report/standard">
        //         <i className="bi bi-file-earmark-bar-graph"></i><span>Reports &amp; Analytics</span>
        //     </Link>
            
        // </li>


        <li className="nav-item">
            <a className="nav-link collapsed" data-bs-target="#ReportSubMenu-nav" data-bs-toggle="collapse" href="#">
            <i className="bi bi-file-earmark-bar-graph"></i><span>Reports &amp; Analytics</span><i className="bi bi-chevron-down ms-auto"></i>
            </a>
            <ul id="ReportSubMenu-nav" className="nav-content collapse " data-bs-parent="#sidebar-nav">
                <li>
                    <Link className="nav-link" href="/page/report/standard">
                        <i className="bi bi-circle"></i><span>Standard</span>
                    </Link>
                </li>
            </ul>
        </li>
    



    );
}