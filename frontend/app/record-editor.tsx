"use client";

import { useEffect, useState } from "react";
import { Check, X } from "lucide-react";

type Medicine={id:number;name:string;generic_name:string;category:string;reorder_level:number};
type Batch={id:number;batch_number:string;expiry:string;unit_cost:number;supplier_id:number|null};
type Supplier={id:number;name:string;contact:string;lead_days:number};
export type EditRecord={type:"medicine";record:Medicine}|{type:"batch";record:Batch}|{type:"supplier";record:Supplier};

export default function RecordEditor({edit,suppliers,onClose,onDone}:{
  edit:EditRecord;suppliers:Supplier[];onClose:()=>void;onDone:()=>void;
}){
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  useEffect(()=>{
    const close=(e:KeyboardEvent)=>{if(e.key==="Escape")onClose();};
    window.addEventListener("keydown",close);return()=>window.removeEventListener("keydown",close);
  },[onClose]);
  const submit=async(e:React.FormEvent<HTMLFormElement>)=>{
    e.preventDefault();setBusy(true);setError("");
    const f=new FormData(e.currentTarget);
    const values=edit.type==="medicine"?
      {name:f.get("name"),generic_name:f.get("generic_name"),category:f.get("category"),reorder_level:Number(f.get("reorder_level"))}:
      edit.type==="supplier"?{name:f.get("name"),contact:f.get("contact"),lead_days:Number(f.get("lead_days"))}:
      {batch_number:f.get("batch_number"),expiry:f.get("expiry"),unit_cost:Number(f.get("unit_cost")),supplier_id:f.get("supplier_id")?Number(f.get("supplier_id")):null};
    try{
      const r=await fetch("/api/"+(edit.type==="medicine"?"medicines":edit.type==="supplier"?"suppliers":"batches")+"/"+edit.record.id,
        {method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(values)});
      const result=await r.json();
      if(!r.ok)throw new Error(typeof result.detail==="string"?result.detail:"Check the entered values.");
      onDone();
    }catch(err){setError(err instanceof Error?err.message:"Unable to save changes.");}
    finally{setBusy(false);}
  };
  return <div className="modal-backdrop" onMouseDown={onClose}><div className="modal" role="dialog" aria-modal="true"
    aria-label={"Edit "+edit.type} onMouseDown={e=>e.stopPropagation()}>
    <div className="modal-header"><h2>Edit {edit.type}</h2><button className="icon-button" onClick={onClose} aria-label="Close dialog"><X size={18}/></button></div>
    <form onSubmit={submit}>
      {edit.type==="medicine"?<>
        <label className="field">Medicine name<input name="name" defaultValue={edit.record.name} required maxLength={100}/></label>
        <label className="field">Generic name<input name="generic_name" defaultValue={edit.record.generic_name} required maxLength={100}/></label>
        <label className="field">Category<input name="category" defaultValue={edit.record.category} required maxLength={60}/></label>
        <label className="field">Reorder level<input name="reorder_level" type="number" min="0" defaultValue={edit.record.reorder_level} required/></label>
      </>:edit.type==="supplier"?<>
        <label className="field">Supplier name<input name="name" defaultValue={edit.record.name} required maxLength={100}/></label>
        <label className="field">Contact desk<input name="contact" defaultValue={edit.record.contact} maxLength={100}/></label>
        <label className="field">Lead time (days)<input name="lead_days" type="number" min="1" max="365" defaultValue={edit.record.lead_days} required/></label>
      </>:<>
        <label className="field">Batch number<input name="batch_number" defaultValue={edit.record.batch_number} required maxLength={60}/></label>
        <label className="field">Expiry date<input name="expiry" type="date" defaultValue={edit.record.expiry} required/></label>
        <label className="field">Unit cost (INR)<input name="unit_cost" type="number" min="0" step=".01" defaultValue={edit.record.unit_cost} required/></label>
        <label className="field">Supplier<select name="supplier_id" defaultValue={edit.record.supplier_id??""}>
          <option value="">No supplier</option>{suppliers.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        <p className="footnote">Use stock movements to change batch quantities.</p>
      </>}
      {error&&<p className="form-error" role="alert">{error}</p>}
      <button className="button primary submit" disabled={busy}><Check size={16}/> {busy?"Saving…":"Save changes"}</button>
    </form>
  </div></div>;
}
