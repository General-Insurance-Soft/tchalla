'use client'

import React from "react";
import { useEffect, useRef } from "react";

import * as echarts from 'echarts';


export default function PieChart({ data = [], height = 400 }) {

    const pieChart = useRef(null);

    useEffect(() => {
        const chart = echarts.init(pieChart.current);
        const resize = () => chart.resize();
        window.addEventListener("resize", resize);
        return () => {
            window.removeEventListener("resize", resize);
            chart.dispose();
        };
    }, []);

    useEffect(() => {
        const chart = echarts.getInstanceByDom(pieChart.current);
        if (!chart) return;
        chart.setOption({
            
            // title: {
            //     text: 'Referer of a Website',
            //     subtext: 'Fake Data',
            //     left: 'center'
            //   },
              tooltip: {
                trigger: 'item'
              },
              legend: {
                orient: 'vertical',
                left: 'left'
              },
              series: [{
                name: 'Access From',
                type: 'pie',
                radius: '50%',
                label: {
                  show: true,
                  formatter: '{b}: {c}'
                },
                data: data,
                emphasis: {
                  itemStyle: {
                    shadowBlur: 10,
                    shadowOffsetX: 0,
                    shadowColor: 'rgba(0, 0, 0, 0.5)'
                  }
                }
              }]
        }, true);
    }, [data])

    return (
        <>
            <div ref={pieChart} style={{ minHeight: `${height}px` }} className="echart"></div>
        </>
    );
}
