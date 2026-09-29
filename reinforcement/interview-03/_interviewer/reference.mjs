export function scoreRetrieval(retrieved,relevant,k) {
  if(!Number.isSafeInteger(k)||k<1)throw new RangeError('Invalid k');
  const selected=[...new Set(retrieved)].slice(0,k),truth=new Set(relevant);
  const hits=selected.filter(id=>truth.has(id)).length;
  return {selected,hits,precision:selected.length?hits/selected.length:0,recall:truth.size?hits/truth.size:0};
}
