"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Sparkles } from "lucide-react";
import ForecastChart from "./forecast-chart";

type Forecast={points:{date:string;quantity:number}[];history?:{date:string;quantity:number}[];mae:number|null;baseline_mae:number|null;daily_estimate:number|null};
type Plan={medicine_id:number;name:string;usable_stock:number;pending_units:number;target_units:number|null;suggested_units:number|null;supplier_name:string|null;lead_days:number;forecast:Forecast};
type Planning={default_lead_days:number;safety_days:number;items:Plan[]};

export default function PlanningStudio({aggregate,revision,onReview}:{
  aggregate:Forecast;revision:object;onReview:(name:string)=>void;
}){
  const [planning,setPlanning]=useState<Planning|null>(null);
  const [selected,setSelected]=useState("");
  const [error,setError]=useState("");
  const [retry,setRetry]=useState(0);
  useEffect(()=>{
    let active=true;
    setError("");
    fetch("/api/planning",{cache:"no-store"}).then(r=>{
      if(!r.ok)throw new Error("Planning data unavailable");
      return r.json() as Promise<Planning>;
    }).then(p=>{if(active)setPlanning(p);}).catch(()=>{if(active)setError("Unable to load replenishment planning.");});
    return()=>{active=false;};
  },[revision,retry]);
  const item=planning?.items.find(p=>String(p.medicine_id)===selected);
  const forecast=selected?item?.forecast:aggregate;
  const suggestions=planning?.items.filter(p=>p.suggested_units!==null&&p.suggested_units>0)
    .sort((a,b)=>(b.suggested_units??0)-(a.suggested_units??0))??[];
  return <>
    <section className="panel">
      <div className="panel-heading"><div><h3>Demand projection</h3><p>14-day forecast from recorded stock issues</p></div>
        <div className="kpi-icon teal"><Sparkles size={20}/></div></div>
      <label className="planning-select">Forecast scope
        <select value={selected} onChange={e=>setSelected(e.target.value)}>
          <option value="">All medicines</option>
          {planning?.items.map(p=><option value={p.medicine_id} key={p.medicine_id}>{p.name}</option>)}
        </select>
      </label>
      {forecast?.points.length?<>
        <ForecastChart forecast={forecast}/>
        <div className="forecast-stats">
          <div><span>Estimated daily demand</span><strong>{forecast.daily_estimate} units</strong></div>
          <div><span>Holdout MAE</span><strong>{forecast.mae}</strong></div>
          <div><span>Baseline MAE</span><strong>{forecast.baseline_mae}</strong></div>
        </div>
        <p className="footnote">A linear trend with weekday adjustments. The shaded range shows the holdout MAE around the forecast, an error guide rather than a confidence interval.</p>
      </>:<p className="empty">At least 28 days of issue history are needed for this forecast.</p>}
    </section>
    <section className="panel lower-panel">
      <div className="panel-heading"><div><h3>Replenishment suggestions</h3>
        <p>Supplier lead time plus {planning?.safety_days??7} buffer days, accounting for pending orders</p></div></div>
      {error?<div className="form-error" role="alert">{error} <button onClick={()=>setRetry(retry+1)}>Retry</button></div>:
       !planning?<p className="empty">Loading planning data…</p>:
       suggestions.length?<div className="table-scroll"><table><thead><tr><th>Medicine</th><th>Supplier</th><th>Lead time</th><th>Usable stock</th><th>On order</th><th>Target</th><th>Suggested</th><th/></tr></thead>
         <tbody>{suggestions.map(p=><tr key={p.medicine_id}><td><b>{p.name}</b></td><td>{p.supplier_name??"Default"}</td><td>{p.lead_days} days</td><td>{p.usable_stock}</td><td>{p.pending_units}</td><td>{p.target_units}</td>
           <td><span className="status warn">{p.suggested_units} units</span></td>
           <td><button className="text-button" onClick={()=>onReview(p.name)}>Review <ArrowRight size={14}/></button></td></tr>)}</tbody></table></div>:
       <p className="empty">No replenishment suggestions from the available forecast history.</p>}
      <p className="footnote">Targets use the most recent order supplier, or the most recent batch supplier. When neither is available, the lead time defaults to {planning?.default_lead_days??14} days. Suggestions subtract unexpired stock and outstanding orders from estimated demand over lead time plus the buffer. Review quantities before ordering.</p>
    </section>
  </>;
}
