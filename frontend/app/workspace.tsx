"use client";

import Link from "next/link";
import ForecastChart from "./forecast-chart";
import DecisionLab from "./decision-lab";
import FulfillmentDialog from "./fulfillment-dialog";
import PlanningStudio from "./planning-studio";
import ReportDetail from "./report-detail";
import RecordEditor, { type EditRecord } from "./record-editor";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity, AlertTriangle, ArrowDownLeft, ArrowRight, ArrowUpRight, BarChart3,
  Bell, Boxes, CalendarClock, Check, ChevronRight, ClipboardList,
  Cross, FileBarChart, LayoutDashboard, Menu, Package, Plus, Search, Sparkles,
  Settings, Stethoscope, TrendingUp, Truck, X, FlaskConical
} from "lucide-react";

type Medicine = { id:number; name:string; generic_name:string; category:string; reorder_level:number; quantity:number };
type Batch = { id:number; medicine_id:number; medicine:string; batch_number:string; quantity:number; expiry:string; unit_cost:number; supplier:string|null; supplier_id:number|null };
type Supplier = { id:number; name:string; contact:string; lead_days:number };
type Movement = { id:number; medicine:string; batch_number:string; kind:string; quantity:number; occurred:string };
type Order = { id:number; supplier:string; medicine:string; quantity:number; received_quantity:number; status:string; created:string };
type Forecast = { points:{date:string; quantity:number}[]; history?:{date:string;quantity:number}[]; mae:number|null; baseline_mae:number|null; daily_estimate:number|null };
type Data = {
  today:string; demo:boolean; medicines:Medicine[]; batches:Batch[]; suppliers:Supplier[];
  movements:Movement[]; orders:Order[]; expiry:Record<string,number>;
  monthly:{month:string; in:number; out:number}[]; forecast:Forecast;
  metrics:{medicines:number; value:number; low:number; near:number};
};
type Section = "Command Center"|"Inventory"|"Expiry Center"|"AI Forecast"|"Decision Lab"|"Suppliers"|"Reports"|"Activity"|"Notifications"|"Settings";
type Dialog = "search"|"medicine"|"batch"|"movement"|"supplier"|"order"|null;
const navigation = [
  {name:"Command Center", icon:LayoutDashboard, group:"WORKSPACE"},
  {name:"Inventory", icon:Boxes, group:"WORKSPACE"},
  {name:"Expiry Center", icon:CalendarClock, group:"WORKSPACE"},
  {name:"AI Forecast", icon:Sparkles, group:"INTELLIGENCE"},
  {name:"Decision Lab", icon:FlaskConical, group:"INTELLIGENCE"},
  {name:"Reports", icon:FileBarChart, group:"INTELLIGENCE"},
  {name:"Suppliers", icon:Truck, group:"OPERATIONS"},
  {name:"Activity", icon:ClipboardList, group:"OPERATIONS"},
  {name:"Notifications", icon:Bell, group:"OPERATIONS"},
  {name:"Settings", icon:Settings, group:"WORKSPACE SETTINGS"},
] as const;
const money = (n:number) => new Intl.NumberFormat("en-IN", {style:"currency",currency:"INR",maximumFractionDigits:0}).format(n);
const shortDate = (s:string) => new Date(s+"T12:00:00").toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"});
const daysLeft = (s:string,today:string) => Math.round((Date.parse(s)-Date.parse(today))/86400000);
const monthLabel = (s:string) => new Date(s+"-01T12:00:00").toLocaleDateString("en-GB",{month:"short"});
const descriptions:Record<Section,string> = {
  "Command Center":"Your pharmacy operations, in one place.",
  Inventory:"Manage your medicine catalogue, batches and stock movements.",
  "Expiry Center":"Monitor batch expiry and prioritize stock by expiry date.",
  "AI Forecast":"Explore demand projections and evaluated model performance.",
  "Decision Lab":"Explore inventory scenarios and review operational signals.",
  Suppliers:"Manage supplier records and purchase orders.",
  Reports:"Review inventory performance and export operational data.",
  Activity:"Review the latest stock movements in your workspace.",
  Notifications:"Review stock and expiry alerts generated from your inventory.",
  Settings:"Manage display preferences for this browser."
};

function MovementChart({data}:{data:Data["monthly"]}) {
  const [received,setReceived]=useState(true);
  const [issued,setIssued]=useState(true);
  const max = Math.max(1,...data.flatMap(d=>[received?d.in:0,issued?d.out:0]));
  const w=600, h=150, left=36, bottom=130, right=590;
  const x=(i:number)=>left+i*(right-left)/(data.length-1);
  const y=(v:number)=>bottom-v/max*110;
  const line=(kind:"in"|"out")=>data.map((d,i)=>(i?"L":"M")+x(i).toFixed(1)+" "+y(d[kind]).toFixed(1)).join(" ");
  return <div className="chart-wrap">
    <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Monthly stock received and issued">
      <defs><linearGradient id="area" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#14b8a6" stopOpacity=".24"/><stop offset="1" stopColor="#14b8a6" stopOpacity=".015"/></linearGradient></defs>
      {[0, .25, .5, .75, 1].map(v=><g key={v}><line x1={left} x2={right} y1={y(v*max)} y2={y(v*max)} stroke="#e2e8f0" strokeDasharray="4 4"/><text x="28" y={y(v*max)+4} textAnchor="end" className="axis">{Math.round(v*max)}</text></g>)}
      {received&&<><path d={line("in")+` L ${right} ${bottom} L ${left} ${bottom} Z`} fill="url(#area)"/>
      <path d={line("in")} fill="none" stroke="#0d9488" strokeWidth="2.6" strokeLinejoin="round"/></>}
      {issued&&<path d={line("out")} fill="none" stroke="#6487c5" strokeWidth="2.3" strokeLinejoin="round"/>}
      {data.map((d,i)=><g key={d.month}><circle cx={x(i)} cy={y(issued?d.out:d.in)} r="4" fill={issued?"#6487c5":"#0d9488"}><title>{d.month}: {d.in} received, {d.out} issued</title></circle><text x={x(i)} y="148" textAnchor="middle" className="axis">{monthLabel(d.month)}</text></g>)}
    </svg>
    <div className="chart-legend"><button aria-pressed={received} onClick={()=>setReceived(!received)}><i className="teal-dot"/>Received</button><button aria-pressed={issued} onClick={()=>setIssued(!issued)}><i className="blue-dot"/>Issued</button></div>
  </div>;
}

function ExpiryChart({expiry}:{expiry:Data["expiry"]}) {
  const colors=["#dc2626","#f59e0b","#eab308","#2dd4bf","#0d9488"];
  const entries=Object.entries(expiry);
  const total=entries.reduce((s,[,v])=>s+v,0);
  let cursor=0;
  const segments=entries.map(([,v],i)=>{const start=cursor;cursor+=total?v/total*100:0;return `${colors[i]} ${start}% ${cursor}%`});
  return <div className="expiry-chart">
    <div className="donut" style={{background:total?`conic-gradient(${segments.join(",")})`:"#e2e8f0"}}><div><strong>{total}</strong><span>Batches</span></div></div>
    <div className="expiry-legend">{entries.map(([key,value],i)=><div key={key}><i style={{background:colors[i]}}/><span>{key}</span><strong>{value}</strong></div>)}</div>
  </div>;
}

function StockHealth({medicines}:{medicines:Medicine[]}){
  const empty=medicines.filter(m=>m.quantity===0).length;
  const low=medicines.filter(m=>m.quantity>0&&m.quantity<m.reorder_level).length;
  const healthy=medicines.length-empty-low;
  const total=medicines.length||1;
  const a=healthy/total*100,b=a+low/total*100;
  return <div className="expiry-chart">
    <div className="donut" style={{background:medicines.length?`conic-gradient(#0d9488 0% ${a}%,#f59e0b ${a}% ${b}%,#dc2626 ${b}% 100%)`:"#e2e8f0"}}>
      <div><strong>{medicines.length}</strong><span>Medicines</span></div>
    </div>
    <div className="expiry-legend">{[["Healthy",healthy,"#0d9488"],["Low stock",low,"#f59e0b"],["Out of stock",empty,"#dc2626"]].map(([label,value,color])=>
      <div key={label}><i style={{background:String(color)}}/><span>{label}</span><strong>{value}</strong></div>)}</div>
  </div>;
}

function ExpiryHeatmap({batches,today,horizon,selected,onSelect}:{batches:Batch[];today:string;horizon:number;selected:string|null;onSelect:(d:string|null)=>void}){
  const counts=new Map<string,number>();
  for(const b of batches)if(b.quantity>0)counts.set(b.expiry,(counts.get(b.expiry)??0)+1);
  const start=Date.parse(today);
  return <div className="heatmap-section">
    <div className="heatmap-title"><strong>Expiry calendar</strong><span>Select a date to filter batches</span>
      {selected&&<button className="text-button" onClick={()=>onSelect(null)}>Clear filter</button>}</div>
    <div className="heatmap-scroll"><div className="heatmap-grid" style={{gridTemplateColumns:`repeat(${Math.ceil((horizon+1)/7)}, minmax(22px, 1fr))`}}>
      {Array.from({length:horizon+1},(_,i)=>{
        const day=new Date(start+i*86400000).toISOString().slice(0,10);
        const count=counts.get(day)??0;
        return <button key={day} className={`heat-cell ${count?(i<=30?"urgent":"soon"):""} ${selected===day?"chosen":""}`}
          title={shortDate(day)+": "+count+" batches"} aria-label={shortDate(day)+", "+count+" batches"}
          aria-pressed={selected===day} onClick={()=>onSelect(selected===day?null:day)}>{Number(day.slice(-2))}</button>;
      })}
    </div></div>
    <div className="heatmap-key"><i/> No expiry <i className="soon"/> Upcoming <i className="urgent"/> Within 30 days</div>
  </div>;
}

function CategoryValue({data,onSelect}:{data:Data;onSelect:(s:string)=>void}){
  const values=new Map<string,number>();
  const category=new Map(data.medicines.map(m=>[m.id,m.category]));
  for(const b of data.batches){
    const c=category.get(b.medicine_id)??"Other";
    values.set(c,(values.get(c)??0)+b.quantity*b.unit_cost);
  }
  const entries=[...values].sort((a,b)=>b[1]-a[1]);
  const max=Math.max(1,...entries.map(e=>e[1]));
  return <div className="category-bars">{entries.map(([c,v])=><button key={c} onClick={()=>onSelect(c)}>
    <span>{c}</span><i><b style={{width:(v/max*100)+"%"}}/></i><strong>{money(v)}</strong>
  </button>)}</div>;
}

function DataTable({headers, rows, empty="No records yet."}:{headers:string[]; rows:(string|number|React.ReactNode)[][]; empty?:string}) {
  return <div className="table-scroll"><table><thead><tr>{headers.map(h=><th key={h}>{h}</th>)}</tr></thead>
    <tbody>{rows.length?rows.map((r,i)=><tr key={i}>{r.map((c,j)=><td key={j}>{c}</td>)}</tr>):<tr><td colSpan={headers.length} className="empty">{empty}</td></tr>}</tbody></table></div>;
}

export default function Workspace() {
  const [section,setSection]=useState<Section>("Command Center");
  const [data,setData]=useState<Data|null>(null);
  const [error,setError]=useState("");
  const [dialog,setDialog]=useState<Dialog>(null);
  const [query,setQuery]=useState("");
  const [filter,setFilter]=useState("");
  const [menu,setMenu]=useState(false);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  const [horizon,setHorizon]=useState(90);
  const [expiryDate,setExpiryDate]=useState<string|null>(null);
  const [period,setPeriod]=useState(12);
  const [fulfillment,setFulfillment]=useState<{type:"issue"}|{type:"receive";orderId:number}|null>(null);
  const [editing,setEditing]=useState<EditRecord|null>(null);
  const [readAlerts,setReadAlerts]=useState<string[]>([]);
  const [theme,setTheme]=useState("light");
  const [reducedMotion,setReducedMotion]=useState(false);
  const [preferencesReady,setPreferencesReady]=useState(false);
  const load=useCallback(async()=>{
    try {
      const r=await fetch("/api/workspace",{cache:"no-store"});
      if(!r.ok) throw new Error("API unavailable");
      setData(await r.json());setError("");
    } catch {setError("The inventory API is unavailable. Start the backend and try again.");}
  },[]);
  useEffect(()=>{void load();},[load]);
  useEffect(()=>{
    try{
      const saved=JSON.parse(localStorage.getItem("medisavoir-preferences")??localStorage.getItem("innovexa-preferences")??"{}");
      setTheme(saved.theme==="dark"?"dark":"light");
      setReducedMotion(saved.reducedMotion===true);
      const alerts=JSON.parse(localStorage.getItem("medisavoir-read-alerts")??localStorage.getItem("innovexa-read-alerts")??"[]");
      if(Array.isArray(alerts))setReadAlerts(alerts.filter((x:unknown)=>typeof x==="string"));
    }catch{}
    setPreferencesReady(true);
  },[]);
  useEffect(()=>{
    if(!preferencesReady)return;
    document.documentElement.dataset.theme=theme;
    document.documentElement.dataset.motion=reducedMotion?"reduced":"standard";
    localStorage.setItem("medisavoir-preferences",JSON.stringify({theme,reducedMotion}));
    localStorage.setItem("medisavoir-read-alerts",JSON.stringify(readAlerts));
  },[theme,reducedMotion,readAlerts,preferencesReady]);
  useEffect(()=>{
    const sync=()=>{
      const requested=new URLSearchParams(window.location.search).get("section");
      const match=navigation.find(n=>n.name===requested);
      setSection(match?.name??"Command Center");
    };
    sync();window.addEventListener("popstate",sync);return()=>window.removeEventListener("popstate",sync);
  },[]);
  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){e.preventDefault();setQuery("");setDialog("search");}
      if(e.key==="Escape"){setDialog(null);setMenu(false);}
    };
    window.addEventListener("keydown",key);return()=>window.removeEventListener("keydown",key);
  },[]);
  useEffect(()=>{if(!notice)return;const timer=setTimeout(()=>setNotice(""),3500);return()=>clearTimeout(timer);},[notice]);
  const go=(s:Section)=>{setSection(s);setFilter("");setDialog(null);setMenu(false);window.history.pushState(null,"",s==="Command Center"?"/workspace":"/workspace?section="+encodeURIComponent(s));window.scrollTo({top:0,behavior:"smooth"});};
  const open=(d:Dialog)=>{setQuery("");setDialog(d);};
  const submit=async(e:React.FormEvent<HTMLFormElement>)=>{
    e.preventDefault(); if(!dialog||dialog==="search")return;
    const form=new FormData(e.currentTarget);
    const values:Record<string,string|number|null>={};
    for(const [k,v] of form.entries()) {
      const s=String(v);
      values[k]=["medicine_id","batch_id","supplier_id","quantity","reorder_level","unit_cost","lead_days"].includes(k)?(s===""?null:Number(s)):s;
    }
    const endpoint={medicine:"medicines",batch:"batches",movement:"movements",supplier:"suppliers",order:"orders"}[dialog];
    setBusy(true);
    try {
      const res=await fetch("/api/"+endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(values)});
      if(!res.ok){const detail=await res.json();throw new Error(typeof detail.detail==="string"?detail.detail:"Check the entered values.");}
      await load();setDialog(null);setNotice("Record saved successfully.");
    } catch(err){setNotice(err instanceof Error?err.message:"Unable to save record.");}
    finally{setBusy(false);}
  };
  const exportCSV=()=>{
    if(!data)return;
    const csv=[["Medicine","Generic name","Category","Quantity","Reorder level"],...data.medicines.map(m=>[m.name,m.generic_name,m.category,m.quantity,m.reorder_level])]
      .map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(",")).join("\n");
    const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
    const a=document.createElement("a");a.href=url;a.download="medisavoir-inventory.csv";a.click();URL.revokeObjectURL(url);
    setNotice("Inventory CSV exported.");
  };
  const matching=useMemo(()=>data?.medicines.filter(m=>(m.name+" "+m.generic_name+" "+m.category).toLowerCase().includes(filter.toLowerCase()))??[],[data,filter]);
  const searchResults=useMemo(()=>navigation.filter(n=>n.name.toLowerCase().includes(query.toLowerCase())),[query]);
  const medicineResults=useMemo(()=>data?.medicines.filter(m=>(m.name+" "+m.generic_name).toLowerCase().includes(query.toLowerCase())).slice(0,6)??[],[data,query]);
  const pageTitle=section==="Command Center"?"Command center":section;
  const alerts=useMemo(()=>{
    if(!data)return [];
    return [
      ...data.batches.filter(b=>b.quantity>0&&daysLeft(b.expiry,data.today)<=30).map(b=>({
        id:"expiry-"+b.id,title:b.medicine+" · "+b.batch_number,
        detail:daysLeft(b.expiry,data.today)<0?"Expired batch":"Expires "+shortDate(b.expiry),
        section:"Expiry Center" as Section})),
      ...data.medicines.filter(m=>m.quantity<m.reorder_level).map(m=>({
        id:"low-"+m.id,title:m.name,detail:"Low stock · "+m.quantity+" units",section:"Inventory" as Section}))
    ];
  },[data]);
  const unread=alerts.filter(a=>!readAlerts.includes(a.id)).length;
  return <div className="app-shell">
    {menu&&<button className="sidebar-scrim" aria-label="Close navigation" onClick={()=>setMenu(false)}/>}
    <aside className={`sidebar ${menu?"is-open":""}`}>
      <Link className="brand brand-link" href="/" aria-label="MÉDISAVOIR landing page"><div className="brand-mark"><Activity size={26} strokeWidth={2.6}/></div><div><strong>MÉDISAVOIR</strong><span>PHARMACY INTELLIGENCE</span></div></Link>
      <div className="side-divider"/>
      <nav aria-label="Main navigation">{navigation.map((item,i)=>{
        const Icon=item.icon;
        return <div key={item.name}>
          {(i===0||navigation[i-1].group!==item.group)&&<div className="nav-group">{item.group}</div>}
          <button className={`nav-item ${section===item.name?"active":""}`} onClick={()=>go(item.name)} aria-current={section===item.name?"page":undefined}>
            <Icon size={19} strokeWidth={1.8}/><span>{item.name}</span>{section===item.name&&<ChevronRight size={15} className="nav-arrow"/>}
          </button>
        </div>;
      })}</nav>
      <div className="side-bottom"><div className="owner-avatar">KS</div><div><strong>Kumar Subodh</strong><span>Project creator</span></div><Stethoscope size={17}/></div>
    </aside>
    <div className="main-column">
      <header className="topbar">
        <button className="mobile-menu" onClick={()=>setMenu(true)} aria-label="Open navigation"><Menu size={21}/></button>
        <div className="breadcrumbs"><span>Workspace</span><ChevronRight size={15}/><strong>{section}</strong></div>
        <div className="top-actions">
          <button className="search-trigger" onClick={()=>open("search")}><Search size={17}/><span>Search workspace</span><kbd>⌘ K</kbd></button>
          <button className="icon-button" onClick={()=>go("Notifications")} aria-label="View notifications"><Bell size={19}/>{unread>0&&<i className="notification-dot"/>}</button>
          <div className="top-avatar" title="Kumar Subodh">KS</div>
        </div>
      </header>
      <main>
        <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line"/> PHARMACY WORKSPACE</div><h1>{pageTitle}</h1><p>{descriptions[section]}</p></div>
          <div className="heading-actions">
            {section==="Command Center"||section==="Reports"?<button className="button secondary" onClick={exportCSV}><FileBarChart size={16}/> Export CSV</button>:null}
            {section==="Inventory"&&<><button className="button secondary" onClick={()=>setFulfillment({type:"issue"})}>FEFO issue</button><button className="button secondary" onClick={()=>open("batch")}><Plus size={16}/> Add batch</button><button className="button primary" onClick={()=>open("medicine")}><Plus size={16}/> Add medicine</button></>}
            {section==="Suppliers"&&<><button className="button secondary" onClick={()=>open("supplier")}><Plus size={16}/> Supplier</button><button className="button primary" onClick={()=>open("order")}><Plus size={16}/> Purchase order</button></>}
            {section==="Activity"&&<button className="button primary" onClick={()=>open("movement")}><Plus size={16}/> Stock movement</button>}
          </div>
        </div>
        {error&&<div className="error-panel">{error} <button onClick={()=>void load()}>Retry</button></div>}
        {!data&&!error&&<div className="loading-panel">Loading workspace…</div>}
        {data&&<>
          {section==="Command Center"&&<>
            <div className="section-caption"><div><span className="live-dot"/> Inventory snapshot</div>{data.demo&&<span className="demo-badge">Demo dataset</span>}</div>
            <div className="kpi-grid">
              {[
                {label:"Total medicines",value:data.metrics.medicines,sub:"Catalogue items",icon:Package,tone:"teal"},
                {label:"Stock valuation",value:money(data.metrics.value),sub:"At purchase cost",icon:BarChart3,tone:"blue"},
                {label:"Low stock",value:data.metrics.low,sub:"Below reorder level",icon:AlertTriangle,tone:"amber"},
                {label:"Near expiry",value:data.metrics.near,sub:"Within 30 days",icon:CalendarClock,tone:"rose"}
              ].map(k=><div className="kpi-card" key={k.label}><div className="kpi-top"><span>{k.label}</span><div className={`kpi-icon ${k.tone}`}><k.icon size={19}/></div></div><strong>{k.value}</strong><small>{k.sub}</small></div>)}
            </div>
            <div className="charts-grid">
              <section className="panel"><div className="panel-heading"><div><h3>Inventory movement</h3><p>Received and issued stock</p></div><select className="period" value={period} onChange={e=>setPeriod(Number(e.target.value))} aria-label="Movement period">{[3,6,12].map(p=><option key={p} value={p}>{p} months</option>)}</select></div>
                <MovementChart data={data.monthly.slice(-period)}/>
              </section>
              <section className="panel"><div className="panel-heading"><div><h3>Expiry distribution</h3><p>Active batches by time remaining</p></div></div><ExpiryChart expiry={data.expiry}/></section>
            </div>
            <div className="charts-grid">
              <section className="panel"><div className="panel-heading"><div><h3>Demand outlook</h3><p>Recorded issues and 14-day projection</p></div><button className="text-button" onClick={()=>go("AI Forecast")}>Explore <ArrowRight size={14}/></button></div>
                <ForecastChart forecast={data.forecast}/></section>
              <section className="panel"><div className="panel-heading"><div><h3>Stock health</h3><p>Medicine catalogue status</p></div></div>
                <StockHealth medicines={data.medicines}/></section>
            </div>
            <section className="panel lower-panel"><div className="panel-heading"><div><h3>Priority batches</h3><p>Nearest expiry dates first</p></div><button className="text-button" onClick={()=>go("Expiry Center")}>View all <ArrowRight size={15}/></button></div>
              <BatchTable batches={data.batches.filter(b=>b.quantity>0).slice(0,4)} today={data.today}/>
            </section>
          </>}
          {section==="Inventory"&&<section className="panel"><div className="panel-heading"><div><h3>Medicine catalogue</h3><p>{matching.length} medicines</p></div><label className="inline-search"><Search size={16}/><input placeholder="Filter medicines" value={filter} onChange={e=>setFilter(e.target.value)}/></label></div>
            <DataTable headers={["Medicine","Generic name","Category","Stock","Reorder level","Action"]} rows={matching.map(m=>[<b key={m.id}>{m.name}</b>,m.generic_name,m.category,<span key={m.id} className={m.quantity<m.reorder_level?"status warn":"status good"}>{m.quantity} units</span>,m.reorder_level,<button key={m.id} className="text-button" onClick={()=>setEditing({type:"medicine",record:m})}>Edit</button>])}/>
            <div className="subheading"><h3>Batch inventory</h3><button className="text-button" onClick={()=>open("movement")}>Record movement <ArrowRight size={15}/></button></div>
            <BatchTable batches={data.batches} today={data.today} onEdit={b=>setEditing({type:"batch",record:b})}/>
          </section>}
          {section==="Expiry Center"&&<section className="panel"><div className="panel-heading"><div><h3>Expiry timeline</h3><p>Active batches ordered by expiry</p></div><div className="segmented">{[30,60,90].map(n=><button className={horizon===n?"selected":""} key={n} onClick={()=>{setHorizon(n);setExpiryDate(null);}}>{n}d</button>)}</div></div>
            <ExpiryHeatmap batches={data.batches} today={data.today} horizon={horizon} selected={expiryDate} onSelect={setExpiryDate}/>
            <BatchTable batches={data.batches.filter(b=>b.quantity>0&&daysLeft(b.expiry,data.today)<=horizon&&(!expiryDate||b.expiry===expiryDate))} today={data.today}/>
          </section>}
          {section==="AI Forecast"&&<PlanningStudio aggregate={data.forecast} revision={data} onReview={name=>{go("Inventory");setFilter(name);}}/>}
          {section==="Decision Lab"&&<DecisionLab data={data} onReview={name=>{go("Inventory");setFilter(name);}}/>}
          {section==="Suppliers"&&<section className="panel"><div className="panel-heading"><div><h3>Supplier directory</h3><p>Registered supply partners</p></div></div>
            <DataTable headers={["Supplier","Contact","Lead time","Action"]} rows={data.suppliers.map(s=>[s.name,s.contact||"—",s.lead_days+" days",
              <button key={s.id} className="text-button" onClick={()=>setEditing({type:"supplier",record:s})}>Edit</button>])}/>
            <div className="subheading"><h3>Purchase orders</h3></div><DataTable headers={["Medicine","Supplier","Ordered","Received","Status","Created","Action"]} rows={data.orders.map(o=>[o.medicine,o.supplier,o.quantity,o.received_quantity,o.status,shortDate(o.created),["Pending","Partially received"].includes(o.status)?<button key={o.id} className="text-button" onClick={()=>setFulfillment({type:"receive",orderId:o.id})}>Receive <ArrowRight size={14}/></button>:"—"])}/>
          </section>}
          {section==="Reports"&&<><section className="panel"><div className="panel-heading"><div><h3>Inventory performance</h3><p>Monthly received and issued quantities</p></div></div><MovementChart data={data.monthly}/><div className="subheading"><h3>Expiry breakdown</h3></div><ExpiryChart expiry={data.expiry}/>
            <div className="subheading"><h3>Value by category</h3></div><CategoryValue data={data} onSelect={c=>{go("Inventory");setFilter(c);}}/>
          </section><ReportDetail revision={data} onReview={name=>{go("Inventory");setFilter(name);}}/></>}
          {section==="Activity"&&<section className="panel"><div className="panel-heading"><div><h3>Stock activity</h3><p>Latest 100 recorded movements</p></div></div>
            <DataTable headers={["Date","Medicine","Batch","Movement","Quantity"]} rows={data.movements.map(v=>[shortDate(v.occurred),v.medicine,v.batch_number,<span key={v.id} className="status good">{v.kind==="in"?<ArrowDownLeft size={13}/>:<ArrowUpRight size={13}/>} {v.kind==="in"?"Received":"Issued"}</span>,v.quantity])}/>
          </section>}
          {section==="Notifications"&&<section className="panel">
            <div className="panel-heading"><div><h3>Inventory alerts</h3><p>{unread} unread alerts</p></div>
              <button className="button secondary" onClick={()=>setReadAlerts(alerts.map(a=>a.id))}>Mark all read</button></div>
            <div className="alert-list">{alerts.length?alerts.map(a=><div key={a.id} className={readAlerts.includes(a.id)?"alert-read":""}>
              <span className="kpi-icon amber"><Bell size={17}/></span><div><b>{a.title}</b><p>{a.detail}</p></div>
              <button className="text-button" onClick={()=>{setReadAlerts(prev=>[...new Set([...prev,a.id])]);go(a.section);}}>Review <ArrowRight size={14}/></button>
            </div>):<p className="empty">No current inventory alerts.</p>}</div>
          </section>}
          {section==="Settings"&&<section className="panel">
            <div className="panel-heading"><div><h3>Display preferences</h3><p>Saved in this browser</p></div></div>
            <div className="settings-row"><div><b>Appearance</b><p>Choose the workspace colour theme.</p></div>
              <select value={theme} onChange={e=>setTheme(e.target.value)}><option value="light">Light</option><option value="dark">Dark</option></select></div>
            <div className="settings-row"><div><b>Reduce motion</b><p>Disable decorative transitions and animations.</p></div>
              <input type="checkbox" checked={reducedMotion} onChange={e=>setReducedMotion(e.target.checked)} aria-label="Reduce motion"/></div>
          </section>}
        </>}
        <footer className="workspace-footer">MÉDISAVOIR <span>·</span> Created by Kumar Subodh</footer>
      </main>
    </div>
    {dialog&&<div className="modal-backdrop" onMouseDown={()=>setDialog(null)}><div className="modal" role="dialog" aria-modal="true" aria-label={dialog==="search"?"Search workspace":"Add record"} onMouseDown={e=>e.stopPropagation()}>
      <div className="modal-header"><h2>{dialog==="search"?"Search workspace":{medicine:"Add medicine",batch:"Add batch",movement:"Record stock movement",supplier:"Add supplier",order:"Create purchase order"}[dialog]}</h2><button className="icon-button" onClick={()=>setDialog(null)} aria-label="Close dialog"><X size={19}/></button></div>
      {dialog==="search"?<><label className="modal-search"><Search size={18}/><input autoFocus placeholder="Search pages or medicines…" value={query} onChange={e=>setQuery(e.target.value)}/></label>
        <div className="search-results">{searchResults.map(n=><button key={n.name} onClick={()=>go(n.name)}><n.icon size={16}/>{n.name}<ChevronRight size={15}/></button>)}
          {query&&medicineResults.map(m=><button key={m.id} onClick={()=>{go("Inventory");setFilter(m.name);}}><Package size={16}/>{m.name}<ChevronRight size={15}/></button>)}
          {!searchResults.length&&!medicineResults.length&&<p className="empty">No matches found.</p>}</div></>:<form onSubmit={submit}>
        {dialog==="medicine"&&<><Field label="Medicine name" name="name"/><Field label="Generic name" name="generic_name"/><Field label="Category" name="category"/><Field label="Reorder level" name="reorder_level" type="number" defaultValue="20"/></>}
        {dialog==="supplier"&&<><Field label="Supplier name" name="name"/><Field label="Contact desk" name="contact" optional/><Field label="Lead time (days)" name="lead_days" type="number" defaultValue="14"/></>}
        {(dialog==="batch"||dialog==="order")&&<label className="field">Medicine<select name="medicine_id" required defaultValue=""><option value="" disabled>Select medicine</option>{data?.medicines.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>}
        {(dialog==="batch"||dialog==="order")&&<label className="field">Supplier<select name="supplier_id" required={dialog==="order"} defaultValue=""><option value="">{dialog==="batch"?"Optional supplier":"Select supplier"}</option>{data?.suppliers.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
        {dialog==="batch"&&<><Field label="Batch number" name="batch_number"/><Field label="Expiry date" name="expiry" type="date"/><Field label="Unit cost (INR)" name="unit_cost" type="number" step="0.01"/></>}
        {(dialog==="batch"||dialog==="order"||dialog==="movement")&&<Field label="Quantity" name="quantity" type="number" defaultValue="1"/>}
        {dialog==="movement"&&<><label className="field">Batch<select name="batch_id" required defaultValue=""><option value="" disabled>Select batch</option>{data?.batches.map(b=><option key={b.id} value={b.id}>{b.medicine} · {b.batch_number}</option>)}</select></label><label className="field">Movement<select name="kind"><option value="out">Stock issued</option><option value="in">Stock received</option></select></label></>}
        <button className="button primary submit" disabled={busy}><Check size={16}/> {busy?"Saving…":"Save record"}</button>
      </form>}
    </div></div>}
    {fulfillment&&data&&<FulfillmentDialog task={fulfillment} medicines={data.medicines} orders={data.orders}
      onClose={()=>setFulfillment(null)} onDone={message=>{setFulfillment(null);setNotice(message);void load();}}/>}
    {editing&&data&&<RecordEditor edit={editing} suppliers={data.suppliers} onClose={()=>setEditing(null)}
      onDone={()=>{setEditing(null);setNotice("Changes saved.");void load();}}/>}
    {notice&&<div className="toast" role="status">{notice}</div>}
  </div>;
}

function Field({label,name,type="text",defaultValue,step,optional=false}:{label:string;name:string;type?:string;defaultValue?:string;step?:string;optional?:boolean}) {
  return <label className="field">{label}<input name={name} type={type} required={!optional} defaultValue={defaultValue} min={type==="number"?(name==="lead_days"?"1":"0"):undefined} max={name==="lead_days"?"365":undefined} step={step??(type==="number"?"1":undefined)}/></label>;
}
function BatchTable({batches,today,onEdit}:{batches:Batch[];today:string;onEdit?:(b:Batch)=>void}) {
  return <DataTable headers={["Medicine","Batch","Quantity","Expiry date","Status",...(onEdit?["Action"]:[])]} rows={batches.map(b=>{
    const days=daysLeft(b.expiry,today);
    return [<b key={b.id}>{b.medicine}</b>,b.batch_number,b.quantity,shortDate(b.expiry),
      <span key={b.id} className={`status ${days<0?"critical":days<=30?"warn":"good"}`}>{days<0?"Expired":days===0?"Today":days+" days"}</span>,
      ...(onEdit?[<button key={b.id} className="text-button" onClick={()=>onEdit(b)}>Edit</button>]:[])];
  })}/>;
}
