'use client'

import React from "react";
import { useEffect, useRef } from "react";

import * as echarts from 'echarts';


export default function BarChart({
    data = [],
    labelField = "month",
    valueField = "count",
    seriesName = "Records",
    valuePrefix = "",
    height = 400,
}) {

    const barChart = useRef(null);

    useEffect(() => {
        const chart = echarts.init(barChart.current);
        const resize = () => chart.resize();
        window.addEventListener("resize", resize);
        return () => {
            window.removeEventListener("resize", resize);
            chart.dispose();
        };
    }, []);

    useEffect(() => {
        const chart = echarts.getInstanceByDom(barChart.current);
        if (!chart) return;
        chart.setOption({
            //color: ['#80FFA5', '#00DDFF', '#37A2FF', '#FF0087', '#FFBF00'],

            xAxis: {
                type: 'category',
                data: data.map(item => item[labelField]),
                axisLabel: { interval: 0, rotate: data.length > 5 ? 25 : 0 }
            },
            yAxis: {
                type: 'value',
                axisLabel: { formatter: (value) => `${valuePrefix}${Number(value).toLocaleString()}` }
            },
            tooltip: {
                trigger: 'axis',
                axisPointer: { type: 'shadow' },
                formatter: (items) => {
                    const item = items[0];
                    return `${item.axisValue}<br/>${seriesName}: ${valuePrefix}${Number(item.value).toLocaleString()}`;
                }
            },
            series: [
                {
                    name: seriesName,
                    data: data.map(item => item[valueField]),
                    type: 'bar'
                }
            ]
        }, true);
    }, [data])

    return (
        <>
            <div id="barChart" ref={barChart} style={{ minHeight: `${height}px` }} className="echart"></div>
        </>
    );
}         