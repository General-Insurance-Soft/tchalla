'use client'

import React from "react";
import { useEffect, useRef } from "react";

import * as echarts from 'echarts';


export default function LineChart({ data = [] }) {

    const lineChart = useRef(null);

    useEffect(() => {
        const chart = echarts.init(lineChart.current);
        const resize = () => chart.resize();
        window.addEventListener("resize", resize);
        return () => {
            window.removeEventListener("resize", resize);
            chart.dispose();
        };
    }, []);

    useEffect(() => {
        const chart = echarts.getInstanceByDom(lineChart.current);
        if (!chart) return;
        chart.setOption({
            //color: ['#80FFA5', '#00DDFF', '#37A2FF', '#FF0087', '#FFBF00'],
            title: { text: 'Business activity' },
            legend: { data: ['Records'] },
            tooltip: {
                trigger: 'axis'
            },
            xAxis: {
                data: data.map(item => item.month)
            },
            yAxis: {},
            series: [
                {
                    data: data.map(item => item.count),
                    name: 'Records',
                    type: 'line',
                    // stack: 'Y',
                    "smooth": true,
                    areaStyle: {
                        color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                            // {offset: 0, color: '#2378f7'},
                            ])
                    }
                }
            ]
        }, true);
    }, [data])

    return (
        <>
            <div id="lineChart" ref={lineChart} style={{ minHeight: "400px" }} className="echart"></div>
        </>
    );
}         