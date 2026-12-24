import test from "node:test";
import assert from "node:assert/strict";
import { demandProfile, expiryBuckets, simulate } from "../app/decision-engine.ts";

const data = {
  today:"2026-12-25",
  medicines:[{id:1,name:"Example",reorder_level:5,quantity:12}],
  batches:[
    {id:1,medicine_id:1,medicine:"Example",batch_number:"A",quantity:5,expiry:"2026-12-25",unit_cost:10,supplier:null},
    {id:2,medicine_id:1,medicine:"Example",batch_number:"B",quantity:7,expiry:"2027-02-01",unit_cost:20,supplier:null}
  ],
  movements:[{id:1,medicine:"Example",batch_number:"A",kind:"out",quantity:28,occurred:"2026-12-24"}],
  suppliers:[],orders:[]
};
test("FEFO uses the earliest batch before it expires",()=>{
  const r=simulate(data,1,{days:2,daily:2});
  assert.equal(r.issued,4); assert.equal(r.expired,3); assert.equal(r.wasteValue,30); assert.equal(r.remaining,5);
});
test("incoming stock cannot be used before its arrival",()=>{
  const r=simulate(data,1,{days:4,daily:10,inbound:20,arrival:2});
  assert.equal(r.firstShortage,1); assert.equal(r.unmet,8); assert.equal(r.issued,32);
});
test("history and expiry windows are calculated from the supplied date",()=>{
  assert.equal(demandProfile(data,"Example").daily,1);
  assert.equal(demandProfile(data,"Unknown").variation,null);
  assert.equal(expiryBuckets(data).find(b=>b.label==="0–7 days").value,50);
});
