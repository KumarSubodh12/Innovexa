"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { Activity, ArrowRight, BarChart3, Boxes, CalendarClock, ChevronRight, Sparkles, Truck } from "lucide-react";
import BodyAtlas from "./body-atlas";

const Heart=dynamic(()=>import("./heart"),{ssr:false,loading:()=> <div className="landing-heart-loading"/>});
const features=[
  {title:"Inventory intelligence",section:"Inventory",icon:Boxes,description:"Manage medicines, batches and stock movements in a single workspace.",kind:"inventory"},
  {title:"Expiry monitoring",section:"Expiry Center",icon:CalendarClock,description:"Identify approaching expiry dates and prioritize batches for review.",kind:"expiry"},
  {title:"Demand forecasting",section:"AI Forecast",icon:Sparkles,description:"Explore demand projections with holdout error and baseline comparisons.",kind:"forecast"},
  {title:"Operational analytics",section:"Reports",icon:BarChart3,description:"Review stock movement, valuation and expiry distribution.",kind:"analytics"}
];

function Preview({kind}:{kind:string}){
  return <div className={"feature-preview "+kind} aria-hidden="true">
    {kind==="inventory"?<div className="preview-list">{[0,1,2].map(i=><div key={i}><i/><span/><b/></div>)}</div>:
    kind==="expiry"?<div className="preview-calendar">{Array.from({length:28},(_,i)=><i key={i} className={i===10||i===11?"urgent":i===16||i===17||i===22?"soon":""}/>)}</div>:
    kind==="forecast"?<svg viewBox="0 0 220 85"><path className="preview-grid" d="M0 20H220 M0 45H220 M0 70H220"/><path d="M0 68L22 55 42 60 65 40 86 46 108 29 130 34" className="preview-line"/><path d="M130 34L155 23 178 27 200 10 220 7" className="preview-dash"/></svg>:
    <div className="preview-bars">{[42,63,51,78,65,92,72,100].map((h,i)=><i key={i} style={{height:h+"%"}}/>)}</div>}
  </div>;
}

export default function Landing(){
  return <div className="marketing">
    <div className="cinema">
      <header className="marketing-nav">
        <Link href="/" className="marketing-brand"><span><Activity size={24} strokeWidth={2.5}/></span>MÉDISAVOIR</Link>
        <nav aria-label="Product navigation">
          <a href="#features">Features</a><a href="#intelligence">Intelligence</a><a href="#about">About</a>
        </nav>
        <Link href="/workspace" className="nav-cta">Open workspace <ArrowRight size={16}/></Link>
      </header>
      <BodyAtlas/>
      <section id="product-intro" className="cinema-hero">
        <div className="cinema-copy">
          <div className="cinema-eyebrow"><span/> SMART PHARMACY INTELLIGENCE</div>
          <h1>Smarter pharmacy.<br/><em>Healthier tomorrow.</em></h1>
          <p>AI-powered inventory, expiry monitoring and demand forecasting for a clearer view of pharmacy operations.</p>
          <div className="cinema-actions">
            <Link href="/workspace" className="cinema-primary">Explore dashboard <ArrowRight size={17}/></Link>
            <a href="#features" className="cinema-secondary">Explore features <ChevronRight size={16}/></a>
          </div>
          <div className="cinema-signals">
            <div><CalendarClock size={20}/><span>Expiry alerts</span></div>
            <div><Sparkles size={20}/><span>Demand insights</span></div>
            <div><Boxes size={20}/><span>Stock tracking</span></div>
          </div>
        </div>
        <div className="cinema-visual">
          <div className="cinema-grid"/><div className="cinema-glow"/><div className="cinema-ring"/>
          <svg className="cinema-ecg" viewBox="0 0 500 90" preserveAspectRatio="none" aria-hidden="true"><path d="M0 50H80L90 44 98 50H140L148 40 157 74 167 10 176 66 185 50H280L290 44 300 50H340L349 40 357 67 369 17 379 61 388 50H500"/></svg>
          <Heart cinematic/>
          <div className="hud-label hud-one"><i/> 3D ANATOMY <span>● ● ●</span></div>
          <div className="hud-label hud-two"><Activity size={14}/> HEART VISUALIZATION</div>
          <div className="hud-lines" aria-hidden="true"><i/><i/><i/></div>
        </div>
      </section>
    </div>
    <section id="features" className="marketing-section">
      <div className="marketing-section-heading"><div><div className="eyebrow"><span className="eyebrow-line"/> PRODUCT WORKSPACE</div>
        <h2>One workspace. Clearer decisions.</h2></div><Link href="/workspace" className="section-link">View command center <ArrowRight size={16}/></Link></div>
      <div className="feature-grid">{features.map(f=><Link className="feature-card" key={f.title} href={"/workspace?section="+encodeURIComponent(f.section)}>
        <Preview kind={f.kind}/><div className="feature-body"><div className="feature-icon"><f.icon size={19}/></div>
          <h3>{f.title}</h3><p>{f.description}</p><span>Open module <ArrowRight size={14}/></span></div>
      </Link>)}</div>
    </section>
    <section id="intelligence" className="marketing-callout"><div><div className="eyebrow"><span className="eyebrow-line"/> OPERATIONS</div><h2>Connected pharmacy workflows</h2><p>Keep supplier records and purchase orders alongside your inventory.</p></div>
      <Link className="button primary" href="/workspace?section=Suppliers"><Truck size={17}/> Supplier workspace <ArrowRight size={16}/></Link></section>
    <footer id="about" className="marketing-footer"><strong>MÉDISAVOIR</strong><span>Intelligence Behind Every Inventory Decision.</span><span>Created by Kumar Subodh</span></footer>
  </div>;
}
