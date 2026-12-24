export type LabData = {
  today: string;
  medicines: { id: number; name: string; reorder_level: number; quantity: number }[];
  batches: { id: number; medicine_id: number; medicine: string; batch_number: string; quantity: number; expiry: string; unit_cost: number; supplier: string | null }[];
  movements: { id: number; medicine: string; batch_number: string; kind: string; quantity: number; occurred: string }[];
  suppliers: { id: number; name: string; lead_days: number }[];
  orders: { id: number; supplier: string; medicine: string; quantity: number; received_quantity: number; status: string; created: string }[];
};

export const dayOffset = (date: string, today: string) =>
  Math.round((Date.parse(date.slice(0,10)) - Date.parse(today)) / 86400000);

export function demandProfile(data: LabData, name: string) {
  const weeks = [0,0,0,0];
  for (const m of data.movements) {
    const age = -dayOffset(m.occurred, data.today);
    if (m.medicine === name && m.kind === "out" && age >= 0 && age < 28) weeks[Math.floor(age/7)] += m.quantity;
  }
  const total = weeks.reduce((a,b)=>a+b,0);
  const mean = total/4;
  const variance = weeks.reduce((s,n)=>s+(n-mean)**2,0)/4;
  return { weeks, total, daily: total/28, variation: mean ? Math.sqrt(variance)/mean : null };
}

export type Scenario = { days: number; daily: number; inbound?: number; arrival?: number; unitCost?: number };
export function simulate(data: LabData, medicineId: number, options: Scenario) {
  const batches = data.batches.filter(b=>b.medicine_id===medicineId && b.quantity>0)
    .map(b=>({left:b.quantity, expiry:dayOffset(b.expiry,data.today), cost:b.unit_cost}));
  const alreadyExpired = batches.filter(b=>b.expiry<0).reduce((s,b)=>s+b.left,0);
  const usable = batches.filter(b=>b.expiry>=0);
  const inboundBatch = (options.inbound??0)>0 && (options.arrival??0)<options.days
    ? {left:options.inbound??0, expiry:options.days+1, cost:options.unitCost??0} : null;
  if (inboundBatch) usable.push(inboundBatch);
  usable.sort((a,b)=>a.expiry-b.expiry);
  let issued=0, unmet=0, expired=0, wasteValue=0, firstShortage: number|null=null, requested=0;
  for(let day=0;day<options.days;day++) {
    const target=Math.floor((day+1)*Math.max(0,options.daily)+1e-8);
    let need=target-requested; requested=target;
    for(const b of usable) {
      if(b===inboundBatch && day<(options.arrival??0)) continue;
      const take=Math.min(b.left,need); b.left-=take; need-=take; issued+=take;
      if(!need) break;
    }
    if(need>0){unmet+=need;if(firstShortage===null)firstShortage=day;}
    for(const b of usable) if(b.expiry===day && b.left>0){expired+=b.left;wasteValue+=b.left*b.cost;b.left=0;}
  }
  return { issued, unmet, expired, wasteValue, remaining:usable.reduce((s,b)=>s+b.left,0), alreadyExpired, firstShortage };
}

export function expiryBuckets(data: LabData) {
  const buckets = [
    {label:"Already expired", min:-Infinity, max:-1},
    {label:"0–7 days", min:0, max:7}, {label:"8–30 days", min:8, max:30},
    {label:"31–60 days", min:31, max:60}, {label:"61–90 days", min:61, max:90},
    {label:"90+ days", min:91, max:Infinity}
  ];
  return buckets.map(b=>{
    const items=data.batches.filter(x=>x.quantity>0&&dayOffset(x.expiry,data.today)>=b.min&&dayOffset(x.expiry,data.today)<=b.max);
    return {...b, batches:items.length, units:items.reduce((s,x)=>s+x.quantity,0), value:items.reduce((s,x)=>s+x.quantity*x.unit_cost,0)};
  });
}
