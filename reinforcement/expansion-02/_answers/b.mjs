const units=n=>{if(!Number.isSafeInteger(n)||n<0)throw new RangeError('Invalid units');};
export function reserve(state,id,estimate) {
  units(estimate);
  if(Object.hasOwn(state.reservations,id))return {status:'duplicate',state};
  const held=Object.values(state.reservations).reduce((a,b)=>a+b,0);
  if(estimate>state.cap-state.spent-held)return {status:'denied',state};
  return {status:'reserved',state:{...state,reservations:{...state.reservations,[id]:estimate}}};
}
function remove(state,id) {if(!Object.hasOwn(state.reservations,id))throw new RangeError('Unknown reservation');const reservations={...state.reservations};delete reservations[id];return {...state,reservations};}
export function settle(state,id,actual) {units(actual);const next=remove(state,id);return {...next,spent:state.spent+actual};}
export function cancel(state,id) {return remove(state,id);}
