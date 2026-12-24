"use client";

import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type Point={date:string;quantity:number};
type Forecast={points:Point[];history?:Point[];mae:number|null};

export default function ForecastChart({forecast}:{forecast:Forecast}){
  if(!forecast.points.length)return <p className="empty">More movement history is needed to generate a forecast.</p>;
  const error=forecast.mae??0;
  const data=[
    ...(forecast.history??[]).map(p=>({date:p.date,actual:p.quantity,projected:null as number|null,band:null as number[]|null})),
    ...forecast.points.map(p=>({date:p.date,actual:null as number|null,projected:p.quantity,band:[Math.max(0,p.quantity-error),p.quantity+error]}))
  ];
  if(forecast.history?.length&&data.length>forecast.history.length){
    const last=data[forecast.history.length-1];
    last.projected=last.actual;
  }
  return <div className="forecast-chart" aria-label="Recorded stock issues and projected demand chart">
    <ResponsiveContainer width="100%" height="100%">
      <ComposedChart data={data} margin={{top:10,right:12,left:-20,bottom:0}}>
        <CartesianGrid stroke="#e2e8f0" strokeDasharray="4 4" vertical={false}/>
        <XAxis dataKey="date" tick={{fontSize:10,fill:"#71869a"}} tickFormatter={s=>new Date(s+"T12:00:00").toLocaleDateString("en-GB",{day:"numeric",month:"short"})} minTickGap={24}/>
        <YAxis tick={{fontSize:10,fill:"#71869a"}}/>
        <Tooltip contentStyle={{borderRadius:10,border:"1px solid #dce7eb",fontSize:12}}/>
        <Area type="monotone" dataKey="band" name="± holdout MAE" stroke="none" fill="#90e2ce" fillOpacity={.35} connectNulls={false}/>
        <Line type="monotone" dataKey="actual" name="Recorded issues" stroke="#0d9488" strokeWidth={2.5} dot={false} connectNulls={false}/>
        <Line type="monotone" dataKey="projected" name="Forecast" stroke="#647acb" strokeWidth={2.5} strokeDasharray="5 4" dot={false} connectNulls={false}/>
      </ComposedChart>
    </ResponsiveContainer>
  </div>;
}
