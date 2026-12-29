import {

    LineChart,

    Line,

    XAxis,

    YAxis,

    CartesianGrid,

    Tooltip,

    ResponsiveContainer

} from "recharts";

function PerformanceChart({

    scores

}) {

    const data = scores.map(

        (score,index)=>({

            Interview:index+1,

            Score:score

        })

    );

    return (

        <div className="chart-card">

            <h2>Performance Trend</h2>

            <ResponsiveContainer

                width="100%"

                height={300}

            >

                <LineChart data={data}>

                    <CartesianGrid strokeDasharray="3 3"/>

                    <XAxis dataKey="Interview"/>

                    <YAxis domain={[0,10]}/>

                    <Tooltip/>

                    <Line

                        type="monotone"

                        dataKey="Score"

                        stroke="#bd9250"

                        strokeWidth={3}

                        dot={{ fill: "#183c59", strokeWidth: 2, r: 4 }}

                        activeDot={{ r: 6 }}

                    />

                </LineChart>

            </ResponsiveContainer>

        </div>

    );

}

export default PerformanceChart;
