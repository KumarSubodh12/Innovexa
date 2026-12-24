"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Activity, ArrowRight, BarChart3, CalendarDays, ChartNoAxesCombined, Download, FlaskConical, Gauge, Layers, PackageSearch, ReceiptText, RefreshCw, ShoppingCart, Truck, Wallet } from "lucide-react";
import { dayOffset, demandProfile, expiryBuckets, simulate, type LabData } from "./decision-engine";

const tools = [
  {id:"scenario",name:"What-if simulator",desc:"Compare stock outcomes before making changes.",icon:FlaskConical},
  {id:"rescue",name:"Expiry rescue queue",desc:"Rank batches by estimated expiry exposure.",icon:PackageSearch},
  {id:"runway",name:"Stock runway",desc:"Estimate when stock may first run short.",icon:Gauge},
  {id:"reorder",name:"Reorder gap",desc:"Estimate coverage gaps across medicines.",icon:ShoppingCart},
  {id:"delay",name:"Supplier delay stress",desc:"Test late deliveries against available stock.",icon:Truck},
  {id:"capital",name:"Capital concentration",desc:"See where inventory value is concentrated.",icon:Wallet},
  {id:"variation",name:"Demand variability",desc:"Compare weekly usage consistency.",icon:ChartNoAxesCombined},
  {id:"anomaly",name:"Movement signals",desc:"Spot changes in recent issue volume.",icon:Activity},
  {id:"trace",name:"Batch explorer",desc:"Review a batch and its recorded movements.",icon:Layers},
  {id:"coverage",name:"Coverage comparison",desc:"Compare days of stock at recent usage rates.",icon:BarChart3},
  {id:"expiry",name:"Expiry exposure map",desc:"Explore units and value by expiry window.",icon:CalendarDays},
  {id:"brief",name:"Daily briefing",desc:"Download a summary of current priorities.",icon:ReceiptText}
] as const;
type Tool = typeof tools[number]["id"];
const money = (n:number) => new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(n);
const number = (n:number) => new Intl.NumberFormat("en-IN",{maximumFractionDigits:1}).format(n);

function Table({heads,rows}:{heads:string[];rows:ReactNode[][]}) {
  return <div className="table-scroll"><table><thead><tr>{heads.map(h=><th key={h}>{h}</th>)}</tr></thead>
    <tbody>{rows.length ? rows.map((r,i)=><tr key={i}>{r.map((v,j)=><td key={j}>{v}</td>)}</tr>)
      : <tr><td colSpan={heads.length} className="empty">No matching records.</td></tr>}</tbody></table></div>;
}
function Metric({label,value,detail}:{label:string;value:string;detail:string}) {
  return <div className="lab-metric"><span>{label}</span><strong>{value}</strong><small>{detail}</small></div>;
}
function Numeric({label,value,set,min=0,max=10000,step=1}:{label:string;value:number;set:(n:number)=>void;min?:number;max?:number;step?:number}) {
  return <label className="lab-field">{label}<input type="number" min={min} max={max} step={step} value={value}
    onChange={e=>set(Math.min(max,Math.max(min,Number(e.target.value)||0)))}/></label>;
}
function saveBrief(text:string) {
  const url=URL.createObjectURL(new Blob([text],{type:"text/plain;charset=utf-8"}));
  const a=document.createElement("a");a.href=url;a.download="medisavoir-briefing.txt";a.click();URL.revokeObjectURL(url);
}

export default function DecisionLab({data,onReview}:{data:LabData;onReview:(name:string)=>void}) {
  const [tool,setTool]=useState<Tool>("scenario");
  const [medicine,setMedicine]=useState(data.medicines[0]?.id??0);
  const [days,setDays]=useState(30);
  const [dailyOverride,setDailyOverride]=useState<number|null>(null);
  const [change,setChange]=useState(100);
  const [incoming,setIncoming]=useState(0);
  const [arrival,setArrival]=useState(7);
  const [delay,setDelay]=useState(7);
  const [buffer,setBuffer]=useState(7);
  const [batch,setBatch]=useState(data.batches[0]?.id??0);
  const [search,setSearch]=useState("");
  const selected=data.medicines.find(m=>m.id===medicine);
  const profiles=useMemo(()=>new Map(data.medicines.map(m=>[m.id,demandProfile(data,m.name)])),[data]);
  const profile=profiles.get(medicine);
  const daily=dailyOverride??profile?.daily??0;
  const baseline=simulate(data,medicine,{days,daily});
  const scenario=simulate(data,medicine,{days,daily:daily*change/100,inbound:incoming,arrival});
  const stock=data.batches.filter(b=>b.medicine_id===medicine&&dayOffset(b.expiry,data.today)>=0).reduce((s,b)=>s+b.quantity,0);
  const risks=useMemo(()=>data.batches.filter(b=>b.quantity>0).map(b=>{
    const remaining=dayOffset(b.expiry,data.today);
    const rate=profiles.get(b.medicine_id)?.daily??0;
    // Earlier batches consume demand first, so allocate expected demand by expiry order.
    const earlier=data.batches.filter(x=>x.medicine_id===b.medicine_id&&x.quantity>0&&dayOffset(x.expiry,data.today)>=0&&
      (x.expiry<b.expiry||(x.expiry===b.expiry&&x.id<b.id))).reduce((s,x)=>s+x.quantity,0);
    const atRisk=remaining<0?b.quantity:rate>0?Math.max(0,b.quantity-Math.max(0,Math.floor((remaining+1)*rate)-earlier)):null;
    return {...b,remaining,atRisk,value:atRisk===null?null:atRisk*b.unit_cost};
  }).filter(b=>b.remaining<=90&&(b.value===null||b.value>0)).sort((a,b)=>(b.value??0)-(a.value??0)||a.remaining-b.remaining),[data,profiles]);
  const supply=selected?data.orders.filter(o=>o.medicine===selected.name).sort((a,b)=>b.id-a.id)[0]:undefined;
  const supplier=data.suppliers.find(s=>s.name===supply?.supplier);
  const lead=supplier?.lead_days??14;
  const pending=selected?data.orders.filter(o=>o.medicine===selected.name&&["Pending","Partially received"].includes(o.status))
    .reduce((s,o)=>s+Math.max(0,o.quantity-o.received_quantity),0):0;
  const delayed=simulate(data,medicine,{days:Math.min(180,lead+delay+buffer),daily,inbound:incoming,arrival:lead+delay});
  const onTime=simulate(data,medicine,{days:Math.min(180,lead+delay+buffer),daily,inbound:incoming,arrival:lead});
  const coverage=data.medicines.map(m=>{
    const rate=profiles.get(m.id)?.daily??0;
    const usable=data.batches.filter(b=>b.medicine_id===m.id&&dayOffset(b.expiry,data.today)>=0).reduce((s,b)=>s+b.quantity,0);
    return {...m,rate,usable,cover:rate?usable/rate:null};
  });
  const capital=data.medicines.map(m=>({...m,value:data.batches.filter(b=>b.medicine_id===m.id).reduce((s,b)=>s+b.quantity*b.unit_cost,0)})).sort((a,b)=>b.value-a.value);
  const totalValue=capital.reduce((s,m)=>s+m.value,0);
  const buckets=expiryBuckets(data);
  const traces=data.batches.filter(b=>(b.medicine+" "+b.batch_number).toLowerCase().includes(search.toLowerCase()));
  const traced=traces.find(b=>b.id===batch)??traces[0];
  const selectMedicine=(id:number)=>{setMedicine(id);setDailyOverride(null);setIncoming(0);};
  const selectTool=(id:Tool)=>setTool(id);
  const simulateMedicine=(id:number)=>{selectMedicine(id);setTool("scenario");};
  const chosen=tools.find(t=>t.id===tool)!;
  const Icon=chosen.icon;
  const controls=<div className="lab-controls">
    <label className="lab-field">Medicine<select value={medicine} onChange={e=>selectMedicine(Number(e.target.value))}>
      {data.medicines.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
    <Numeric label="Daily demand (units)" value={daily} set={setDailyOverride} max={10000} step={.1}/>
    <button className="button secondary" onClick={()=>setDailyOverride(null)}><RefreshCw size={15}/> Use recorded rate</button>
  </div>;
  const rateNote=<p className="lab-note">Recorded rate uses available issues from the last 28 days. The workspace returns up to 100 recent movements, so rates may be incomplete.</p>;
  const review=(name:string)=><button className="text-button" onClick={()=>onReview(name)}>Review <ArrowRight size={14}/></button>;
  const briefText=()=>[
    "MÉDISAVOIR daily briefing · "+data.today,
    "Expiry exposure (estimated using recorded demand)",
    ...risks.slice(0,8).map(b=>b.medicine+" / "+b.batch_number+" · "+b.remaining+" days · "+(b.value===null?"No demand estimate":money(b.value))),
    "Lowest estimated coverage",
    ...coverage.filter(m=>m.cover!==null).sort((a,b)=>a.cover!-b.cover!).slice(0,5).map(m=>m.name+" · "+number(m.cover!)+" days"),
    "Estimates are planning aids. Review current records before acting."
  ].join("\n");
  return <>
    <section className="panel lab-picker">
      <div className="panel-heading"><div><h3>Decision tools</h3><p>Choose a tool to explore your inventory.</p></div><span className="demo-badge">12 tools</span></div>
      <div className="lab-tools">{tools.map(t=><button key={t.id} className={tool===t.id?"active":""} aria-pressed={tool===t.id} onClick={()=>selectTool(t.id)}>
        <t.icon size={18}/><span>{t.name}</span></button>)}</div>
    </section>
    <section className="panel lab-detail">
      <div className="panel-heading"><div><div className="eyebrow"><span className="eyebrow-line"/> DECISION LAB</div>
        <h3><Icon size={19}/> {chosen.name}</h3><p>{chosen.desc}</p></div></div>
      {!data.medicines.length && !["expiry","brief","trace"].includes(tool) ? <p className="empty">Add a medicine to use this tool.</p> : <>
      {tool==="scenario"&&<>
        {controls}<div className="lab-controls">
          <label className="lab-field">Horizon<select value={days} onChange={e=>setDays(Number(e.target.value))}>{[7,14,30,60,90].map(n=><option key={n} value={n}>{n} days</option>)}</select></label>
          <Numeric label="Demand level (% of baseline)" value={change} set={setChange} max={300}/>
          <Numeric label="Extra incoming units" value={incoming} set={setIncoming}/>
          <Numeric label="Arrival in days" value={arrival} set={setArrival} max={90}/>
        </div>
        <div className="lab-metrics"><Metric label="Scenario unmet demand" value={number(scenario.unmet)} detail={"Baseline "+number(baseline.unmet)}/>
          <Metric label="Scenario expiry value" value={money(scenario.wasteValue)} detail={"Baseline "+money(baseline.wasteValue)}/>
          <Metric label="Scenario closing stock" value={number(scenario.remaining)} detail={"Baseline "+number(baseline.remaining)}/></div>
        <p className="lab-note">Daily FEFO simulation. Incoming units are assumed to remain valid beyond the horizon. No inventory is changed.</p>{rateNote}
      </>}
      {tool==="rescue"&&<>
        <Table heads={["Medicine / batch","Days to expiry","Estimated units at risk","Value at risk","Action"]} rows={risks.map(b=>[
          b.medicine+" · "+b.batch_number,b.remaining,b.atRisk===null?"No rate":number(b.atRisk),b.value===null?"—":money(b.value),review(b.medicine)])}/>
        <p className="lab-note">Estimates allocate recorded demand to earlier-expiring batches first. Review expiry dates and demand before acting.</p>{rateNote}
      </>}
      {tool==="runway"&&<>
        {controls}<div className="lab-metrics"><Metric label="First shortage" value={baseline.firstShortage===null?"None in "+days+" days":"Day "+(baseline.firstShortage+1)} detail="Includes batch expiry"/>
          <Metric label="Usable stock today" value={number(stock)} detail="Excludes expired batches"/>
          <Metric label="Unmet demand" value={number(baseline.unmet)} detail={"Over "+days+" days"}/></div>
        <div className="lab-controls"><label className="lab-field">Horizon<select value={days} onChange={e=>setDays(Number(e.target.value))}>{[7,14,30,60,90].map(n=><option key={n} value={n}>{n} days</option>)}</select></label></div>{rateNote}
      </>}
      {tool==="reorder"&&<>
        <div className="lab-controls"><Numeric label="Buffer days" value={buffer} set={setBuffer} max={60}/></div>
        <Table heads={["Medicine","Lead + buffer","Usable stock","Pending units","Estimated gap","Action"]} rows={coverage.map(m=>{
          const order=data.orders.filter(o=>o.medicine===m.name).sort((a,b)=>b.id-a.id)[0];
          const l=data.suppliers.find(s=>s.name===order?.supplier)?.lead_days??14;
          const p=data.orders.filter(o=>o.medicine===m.name&&["Pending","Partially received"].includes(o.status)).reduce((s,o)=>s+Math.max(0,o.quantity-o.received_quantity),0);
          const result=simulate(data,m.id,{days:l+buffer,daily:m.rate});
          return [m.name,l+" + "+buffer+" days",m.usable,p,number(Math.max(0,result.unmet-p)),review(m.name)];
        })}/>
        <p className="lab-note">Pending units are assumed to arrive in time. A 14-day lead is used when no supplier is known.</p>{rateNote}
      </>}
      {tool==="delay"&&<>
        {controls}<div className="lab-controls"><Numeric label="Planned delivery units" value={incoming} set={setIncoming}/>
          <Numeric label="Extra delay (days)" value={delay} set={setDelay} max={60}/>
          <Numeric label="Buffer days" value={buffer} set={setBuffer} max={60}/></div>
        <div className="lab-metrics"><Metric label="Expected lead" value={lead+" days"} detail={supplier?.name??"Default estimate"}/>
          <Metric label="On-time shortfall" value={number(onTime.unmet)} detail="Units"/>
          <Metric label="Delayed shortfall" value={number(delayed.unmet)} detail={"Arrival on day "+(lead+delay)}/></div>{rateNote}
      </>}
      {tool==="capital"&&<>
        <div className="lab-metrics"><Metric label="Inventory value" value={money(totalValue)} detail="At recorded unit cost"/>
          <Metric label="Largest share" value={totalValue?number((capital[0]?.value??0)/totalValue*100)+"%":"0%"} detail={capital[0]?.name??"No records"}/></div>
        <Table heads={["Medicine","Value","Share","Action"]} rows={capital.map(m=>[m.name,money(m.value),<div key={m.id} className="lab-bar"><i style={{width:(totalValue?m.value/totalValue*100:0)+"%"}}/></div>,review(m.name)])}/>
      </>}
      {tool==="variation"&&<>
        <Table heads={["Medicine","Recent 4 weeks","Daily rate","Variation","Action"]} rows={coverage.map(m=>{
          const p=profiles.get(m.id)!;return [m.name,p.weeks.slice().reverse().join(" / "),number(p.daily),p.variation===null?"No history":number(p.variation*100)+"%",review(m.name)];
        })}/><p className="lab-note">Variation is weekly standard deviation divided by the weekly mean. Higher values indicate less consistent recorded usage.</p>{rateNote}
      </>}
      {tool==="anomaly"&&<>
        <Table heads={["Medicine","Last 7 days","Prior weekly average","Change","Action"]} rows={coverage.map(m=>{
          const w=profiles.get(m.id)!.weeks, previous=(w[1]+w[2]+w[3])/3;
          return [m.name,w[0],number(previous),previous?number((w[0]-previous)/previous*100)+"%":"No baseline",review(m.name)];
        })}/><p className="lab-note">Compares the latest seven days with the preceding three weeks. Review changes alongside actual operations.</p>{rateNote}
      </>}
      {tool==="trace"&&<>
        <div className="lab-controls"><label className="lab-field">Find batch<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Medicine or batch number"/></label>
          <label className="lab-field">Batch<select value={traced?.id??""} onChange={e=>setBatch(Number(e.target.value))}>{!traces.length&&<option value="">No matches</option>}{traces.map(b=><option key={b.id} value={b.id}>{b.medicine} · {b.batch_number}</option>)}</select></label></div>
        {traced&&<><div className="lab-metrics"><Metric label="Current quantity" value={number(traced.quantity)} detail={traced.batch_number}/>
          <Metric label="Expiry" value={traced.expiry} detail={traced.supplier??"No supplier recorded"}/></div>
          <Table heads={["Date","Movement","Units"]} rows={data.movements.filter(m=>m.medicine===traced.medicine&&m.batch_number===traced.batch_number).map(m=>[m.occurred.slice(0,10),m.kind==="out"?"Issued":"Received",m.quantity])}/></>}
        <p className="lab-note">Shows movements available in the workspace’s recent history.</p>
      </>}
      {tool==="coverage"&&<>
        <Table heads={["Medicine","Usable units","Daily rate","Days of coverage","Action"]} rows={coverage.slice().sort((a,b)=>(a.cover??Infinity)-(b.cover??Infinity)).map(m=>[
          m.name,m.usable,number(m.rate),m.cover===null?"No rate":number(m.cover),<button key={m.id} className="text-button" onClick={()=>simulateMedicine(m.id)}>Simulate <ArrowRight size={14}/></button>])}/>
        <p className="lab-note">Coverage divides current unexpired units by the recorded daily rate. It does not account for future expiry.</p>{rateNote}
      </>}
      {tool==="expiry"&&<>
        <div className="lab-metrics">{buckets.map(b=><Metric key={b.label} label={b.label} value={money(b.value)} detail={b.units+" units · "+b.batches+" batches"}/>)}</div>
        <Table heads={["Window","Batches","Units","Value"]} rows={buckets.map(b=>[b.label,b.batches,b.units,money(b.value)])}/>
      </>}
      {tool==="brief"&&<>
        <pre className="lab-brief">{briefText()}</pre><button className="button primary" onClick={()=>saveBrief(briefText())}><Download size={16}/> Download briefing</button>
      </>}
      </>}
    </section>
  </>;
}
