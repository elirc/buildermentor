export function scoreRetrieval({expected,predicted,k}) {
  if (!Number.isInteger(k) || k<1 || k>100) throw new RangeError('Invalid k');
  const gold=new Set(expected),selected=[...new Set(predicted)].slice(0,k);
  const hits=selected.filter(id=>gold.has(id)).length;
  const first=selected.findIndex(id=>gold.has(id));
  return {selected,hits,precision:selected.length?hits/selected.length:0,recall:gold.size?hits/gold.size:null,reciprocalRank:first<0?0:1/(first+1)};
}
