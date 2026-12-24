"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { Activity, ArrowDown, ArrowUpRight, Bone, Brain, Droplet, Footprints, Hand, HeartPulse, Info, Layers, Leaf, ScanLine, Wind } from "lucide-react";

const BodyScene = dynamic(() => import("./body-scene"), { ssr: false,
  loading: () => <div className="atlas-loading">Loading 3D anatomy…</div> });

export type OrganId = "brain" | "lungs" | "heart" | "stomach" | "intestine" | "liver" | "kidneys" | "pancreas" | "bladder" | "arms" | "legs" | "bones" | "muscles" | "vessels" | "nerves";
export type BodyLayer = "organs" | "muscles" | "bones" | "vessels" | "nerves";
export const organs: Record<OrganId, { name: string; medicine?: string; context: string; source?: string }> = {
  brain: { name: "Brain", medicine: "Levetiracetam", context: "Used to help prevent seizures caused by epilepsy.", source: "https://www.nhs.uk/medicines/levetiracetam/" },
  lungs: { name: "Lungs", medicine: "Salbutamol", context: "A reliever medicine for symptoms of asthma and COPD.", source: "https://www.nhs.uk/medicines/salbutamol-inhaler/about-salbutamol-inhalers/" },
  heart: { name: "Heart & circulation", medicine: "Atorvastatin", context: "Lowers cholesterol and can help prevent cardiovascular events.", source: "https://www.nhs.uk/medicines/atorvastatin/" },
  stomach: { name: "Stomach", medicine: "Omeprazole", context: "Reduces stomach acid and is used for conditions such as reflux.", source: "https://www.nhs.uk/medicines/omeprazole/" },
  intestine: { name: "Intestines", medicine: "Macrogol", context: "A laxative used to treat constipation.", source: "https://www.nhs.uk/medicines/macrogol/" },
  liver: { name: "Liver", context: "Processes nutrients and many substances carried in the blood." },
  kidneys: { name: "Kidneys", context: "Filter blood and help regulate fluid and electrolyte balance." },
  pancreas: { name: "Pancreas", medicine: "Insulin", context: "Insulin is used to manage diabetes. Treatment depends on the individual.", source: "https://www.nhs.uk/medicines/insulin/" },
  bladder: { name: "Urinary bladder", context: "Stores urine before it leaves the body." },
  arms: { name: "Arms & hands", context: "Bones, muscles, nerves and vessels work together to support movement and sensation." },
  legs: { name: "Legs & feet", context: "Muscles, joints and bones support standing and movement." },
  bones: { name: "Skeleton", context: "The skeleton supports the body and protects many internal organs." },
  muscles: { name: "Muscles", context: "Skeletal muscles contract to move and stabilize the body." },
  vessels: { name: "Blood vessels", context: "Arteries and veins carry blood throughout the body." },
  nerves: { name: "Nerves", context: "Nerves carry signals between the brain, spinal cord and body." }
};
const icons: Record<OrganId, typeof Activity> = { brain: Brain, lungs: Wind, heart: HeartPulse, stomach: Leaf, intestine: Activity,
  liver: Activity, kidneys: Droplet, pancreas: Activity, bladder: Droplet, arms: Hand, legs: Footprints, bones: Bone, muscles: Layers, vessels: Droplet, nerves: Activity };
const ids = Object.keys(organs) as OrganId[];
const layers: BodyLayer[] = ["organs", "muscles", "bones", "vessels", "nerves"];

function BodyFallback() {
  return <svg className="atlas-fallback" viewBox="0 0 230 430" role="img" aria-label="Front view of a green anatomical mannequin">
    <path fill="#10734e" stroke="#5bf2ad" strokeWidth="2" d="M99 63 Q84 53 86 32 Q86 10 115 9 Q144 10 144 32 Q145 53 131 63 L130 72 Q154 73 168 84 L183 130 197 177 191 183 181 178 163 137 148 105 144 148 150 183 144 214 136 268 131 326 137 388 151 404 150 412 124 412 117 403 110 340 108 277 105 244 102 278 98 342 94 403 87 412 62 412 62 404 77 388 83 326 79 268 71 214 65 183 70 148 67 105 53 137 39 178 29 183 23 177 37 130 52 84 Q66 73 100 72Z"/>
    <g fill="#87ffbd" stroke="#d2ffe1"><ellipse cx="115" cy="32" rx="17" ry="13"/><ellipse cx="102" cy="104" rx="8" ry="17"/><ellipse cx="128" cy="104" rx="8" ry="17"/><path d="M115 120 C104 110 100 123 116 135 C133 122 126 111 115 120Z"/><ellipse cx="107" cy="148" rx="11" ry="8"/></g>
  </svg>;
}

export default function BodyAtlas() {
  const [active, setActive] = useState<OrganId>("heart");
  const [layer, setLayer] = useState<BodyLayer>("organs");
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(media.matches);
    update(); media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const organ = organs[active], Icon = icons[active];
  return <section className="atlas-hero" aria-labelledby="atlas-heading">
    <div className="atlas-intro">
      <div className="cinema-eyebrow"><span/> INTERACTIVE ANATOMY</div>
      <h1 id="atlas-heading">Explore the<br/><em>human body.</em></h1>
      <p>Explore anatomical layers, from internal organs to the muscles and bones of the arms and legs.</p>
      <a href="#product-intro" className="cinema-secondary"><ArrowDown size={16}/> Continue to MÉDISAVOIR</a>
      <div className="atlas-organ-buttons" aria-label="Choose an organ">
        {ids.slice(0,4).map(id => { const Symbol = icons[id]; return <button key={id} type="button" className={active === id ? "active" : ""}
          aria-pressed={active === id} onMouseEnter={() => setActive(id)} onFocus={() => setActive(id)} onClick={() => {setActive(id); setLayer("organs");}}><Symbol size={15}/>{organs[id].name}</button>; })}
      </div>
      <label className="atlas-select">Explore any region
        <select value={active} onChange={e => { const id = e.target.value as OrganId; setActive(id); if(!["arms","legs","bones","muscles","vessels","nerves"].includes(id)) setLayer("organs"); }}>
          {ids.map(id => <option key={id} value={id}>{organs[id].name}</option>)}
        </select>
      </label>
    </div>
    <div className="atlas-stage">
      <div className="atlas-stage-grid"/><div className="atlas-stage-ring"/>
      <div className="atlas-scene">{reduced ? <BodyFallback/> : <BodyScene active={active} layer={layer} onSelect={setActive} fallback={<BodyFallback/>}/>}</div>
      <div className="atlas-stage-label"><ScanLine size={13}/> 3D ANATOMY</div>
      <div className="atlas-layers" aria-label="Anatomical layers">{layers.map(item => <button key={item} type="button" aria-pressed={layer === item}
        onClick={() => { setLayer(item); if(item !== "organs") setActive(item); }} className={layer === item ? "active" : ""}>{item}</button>)}</div>
      <div className="atlas-stage-hint">Hover or select a region</div>
    </div>
    <aside className="atlas-info" aria-live="polite">
      <div className="atlas-info-icon"><Icon size={21}/></div>
      <span className="atlas-kicker">SELECTED REGION</span><h2>{organ.name}</h2>
      <div className="atlas-medicine"><span>{organ.medicine ? "Medicine example" : "Anatomy notes"}</span>{organ.medicine && <strong>{organ.medicine}</strong>}<p>{organ.context}</p></div>
      {organ.source && <a href={organ.source} target="_blank" rel="noreferrer">Read NHS information <ArrowUpRight size={14}/></a>}
      <p className="atlas-note"><Info size={14}/> Educational examples only. Consult a qualified clinician for treatment decisions.</p>
    </aside>
    <div className="atlas-credit">3D anatomy by <a href="https://marrow-atlas.netlify.app/credits/" target="_blank" rel="noreferrer">Marrow, Z-Anatomy &amp; BodyParts3D</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a></div>
  </section>;
}
