"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";

type Row={id:number;name:string;category:string;quantity:number;value:number;value_share:number;abc:string;last_issue:string|null;slow_moving:boolean};
type Report={total_value:number;items:Row[]};
const money=(v:number)=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(v);

export default function ReportDetail({revision,onReview}:{revision:object;onReview:(name:string)=>void}){
  const [report,setReport]=useState<Report|null>(null);
  const [error,setError]=useState("");
  const [slowOnly,setSlowOnly]=useState(false);
  const [retry,setRetry]=useState(0);
  useEffect(()=>{
    let active=true;
    setError("");
    fetch("/api/reports/inventory",{cache:"no-store"}).then(r=>{
      if(!r.ok)throw new Error("Report unavailable");
      return r.json() as Promise<Report>;
    }).then(r=>{if(active)setReport(r);}).catch(()=>{if(active)setError("Unable to load inventory report.");});
    return()=>{active=false;};
  },[revision,retry]);
  const rows=report?.items.filter(r=>!slowOnly||r.slow_moving)??[];
  return <section className="panel lower-panel">
    <div className="panel-heading"><div><h3>Inventory value analysis</h3><p>ABC classification and slow-moving stock</p></div>
      <div className="report-downloads">
        <a className="button secondary" href="/api/reports/inventory/xlsx" download><Download size={15}/> Excel</a>
        <a className="button secondary" href="/api/reports/inventory/pdf" download><Download size={15}/> PDF</a>
      </div>
    </div>
    <div className="segmented report-filter"><button className={!slowOnly?"selected":""} onClick={()=>setSlowOnly(false)}>All stock</button>
      <button className={slowOnly?"selected":""} onClick={()=>setSlowOnly(true)}>Slow moving</button></div>
    {error?<p className="form-error" role="alert">{error} <button onClick={()=>setRetry(retry+1)}>Retry</button></p>:
     !report?<p className="empty">Loading report…</p>:
     <div className="table-scroll"><table><thead><tr><th>Medicine</th><th>Value</th><th>Share</th><th>ABC</th><th>Last issue</th><th/></tr></thead>
       <tbody>{rows.length?rows.map(r=><tr key={r.id}><td><b>{r.name}</b></td><td>{money(r.value)}</td>
         <td><div className="share-meter"><i style={{width:r.value_share+"%"}}/></div> {r.value_share}%</td><td>{r.abc}</td>
         <td>{r.last_issue??"No record"}</td><td><button className="text-button" onClick={()=>onReview(r.name)}>Review</button></td></tr>):
         <tr><td colSpan={6} className="empty">No matching records.</td></tr>}</tbody></table></div>}
    <p className="footnote">ABC uses cumulative stock value thresholds of 80% and 95%. Slow moving means stock is on hand with no recorded issue in the last 90 days.</p>
  </section>;
}
