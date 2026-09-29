export function validateMcq(value,allowedSourceIds) {
  const text=v=>{if(typeof v!=='string'||!v.trim())throw new TypeError('Invalid text');return v.trim();};
  if(!value||typeof value!=='object'||Array.isArray(value))throw new TypeError('Invalid object');
  const stem=text(value.stem);
  if(!Array.isArray(value.options)||value.options.length<2||value.options.length>4)throw new TypeError('Invalid options');
  const options=value.options.map(o=>{if(!o||typeof o!=='object')throw new TypeError('Invalid option');return {id:text(o.id),text:text(o.text)};});
  if(new Set(options.map(o=>o.id)).size!==options.length)throw new TypeError('Duplicate option');
  const correctOptionId=text(value.correctOptionId);
  if(!options.some(o=>o.id===correctOptionId))throw new TypeError('Missing correct option');
  if(!Array.isArray(value.sourceIds)||value.sourceIds.some(id=>typeof id!=='string'||!allowedSourceIds.includes(id)))throw new TypeError('Invalid source');
  return {stem,options,correctOptionId,sourceIds:[...new Set(value.sourceIds)]};
}
