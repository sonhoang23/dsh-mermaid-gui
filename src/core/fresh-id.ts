/** Allocate a portable unique explicit ID without modifying existing references. */
export function freshId(prefix:string,ids:Iterable<string>):string{
  const used=new Set(ids);let i=1;while(used.has(prefix+i))i++;return prefix+i
}
