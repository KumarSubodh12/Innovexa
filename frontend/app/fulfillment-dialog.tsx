"use client";

import { useEffect, useState } from "react";
import { Check, X } from "lucide-react";

type Medicine={id:number;name:string};
type Order={id:number;medicine:string;supplier:string;quantity:number;received_quantity:number;status:string};
type Task={type:"issue"}|{type:"receive";orderId:number};
type Plan={allocations:{batch_id:number;batch_number:string;expiry:string;quantity:number}[];shortfall:number};

async function post(path:string,body:unknown){
  const response=await fetch("/api/"+path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
  const result=await response.json();
  if(!response.ok)throw new Error(typeof result.detail==="string"?result.detail:"Check the entered values.");
  return result;
}

export default function FulfillmentDialog({task,medicines,orders,onClose,onDone}:{
  task:Task;medicines:Medicine[];orders:Order[];onClose:()=>void;onDone:(message:string)=>void;
}){
  const [medicine,setMedicine]=useState("");
  const [quantity,setQuantity]=useState(1);
  const [plan,setPlan]=useState<Plan|null>(null);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const order=task.type==="receive"?orders.find(o=>o.id===task.orderId):undefined;
  useEffect(()=>{
    const close=(e:KeyboardEvent)=>{if(e.key==="Escape")onClose();};
    window.addEventListener("keydown",close);return()=>window.removeEventListener("keydown",close);
  },[onClose]);
  const run=async(e:React.FormEvent<HTMLFormElement>)=>{
    e.preventDefault();setBusy(true);setError("");
    try{
      if(task.type==="issue"){
        const request={medicine_id:Number(medicine),quantity};
        if(!plan){setPlan(await post("allocations/preview",request));return;}
        await post("issue",request);onDone("Stock issued using FEFO allocation.");
      }else{
        const form=new FormData(e.currentTarget);
        await post("orders/"+task.orderId+"/receive",{batch_number:form.get("batch_number"),expiry:form.get("expiry"),unit_cost:Number(form.get("unit_cost")),quantity:Number(form.get("quantity"))});
        onDone("Purchase order received into inventory.");
      }
    }catch(err){setError(err instanceof Error?err.message:"Unable to complete the operation.");}
    finally{setBusy(false);}
  };
  return <div className="modal-backdrop" onMouseDown={onClose}>
    <div className="modal" role="dialog" aria-modal="true" aria-label={task.type==="issue"?"FEFO stock issue":"Receive order"} onMouseDown={e=>e.stopPropagation()}>
      <div className="modal-header"><h2>{task.type==="issue"?"FEFO stock issue":"Receive purchase order"}</h2><button className="icon-button" onClick={onClose} aria-label="Close dialog"><X size={18}/></button></div>
      <form onSubmit={run}>
        {task.type==="issue"?<>
          <p className="footnote">Allocate the earliest-expiring available batches first. Expired batches are excluded.</p>
          <label className="field">Medicine<select required value={medicine} onChange={e=>{setMedicine(e.target.value);setPlan(null);}}><option value="">Select medicine</option>{medicines.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
          <label className="field">Quantity<input type="number" min="1" required value={quantity} onChange={e=>{setQuantity(Number(e.target.value));setPlan(null);}}/></label>
          {plan&&<div className="allocation-plan"><strong>Allocation preview</strong>
            {plan.allocations.map(a=><div key={a.batch_id}><span>{a.batch_number} · {a.expiry}</span><b>{a.quantity} units</b></div>)}
            {plan.shortfall>0&&<p className="form-error">Short by {plan.shortfall} units. Reduce the quantity to continue.</p>}
          </div>}
        </>:<>
          <p className="footnote">{order?.medicine} · {order?.supplier} · {(order?.quantity??0)-(order?.received_quantity??0)} units outstanding</p>
          <label className="field">Quantity received<input name="quantity" type="number" min="1" max={(order?.quantity??0)-(order?.received_quantity??0)} defaultValue={(order?.quantity??0)-(order?.received_quantity??0)} required/></label>
          <label className="field">Batch number<input name="batch_number" required maxLength={60}/></label>
          <label className="field">Expiry date<input name="expiry" type="date" required/></label>
          <label className="field">Unit cost (INR)<input name="unit_cost" type="number" min="0" step="0.01" required/></label>
          <p className="footnote">This receipt adds the entered quantity as a new batch. Remaining units stay on order.</p>
        </>}
        {error&&<p className="form-error" role="alert">{error}</p>}
        <button className="button primary submit" disabled={busy||!!plan?.shortfall}><Check size={16}/> {busy?"Working…":task.type==="receive"?"Receive order":plan?"Confirm issue":"Preview allocation"}</button>
      </form>
    </div>
  </div>;
}
