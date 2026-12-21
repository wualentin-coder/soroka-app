const tokens=text=>[...String(text).matchAll(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)].map(m=>({text:m[0],at:m.index}));
function timedWords(text,start,end,words=[],offset=0){
 const list=tokens(text), keys=list.map(word=>norm(word.text));
 const total=list.reduce((sum,word)=>sum+Math.sqrt(word.text.length),0);
 let weight=0;
 const result=list.map(word=>{
  const from=start+(end-start)*weight/total;
  weight+=Math.sqrt(word.text.length);
  return {...word,start:from,end:start+(end-start)*weight/total,estimated:true};
 });
 const matchesAt=(parts,at)=>parts.every((part,index)=>part===keys[at+index]);
 const matches=[];
 let cursor=0;
 for(const word of words){
  if(!Number.isFinite(word.start)||!Number.isFinite(word.end)||word.end<=word.start)continue;
  const parts=tokens(word.text||'').map(part=>norm(part.text));
  if(!parts.length)continue;
  let first=cursor;
  while(first<=keys.length-parts.length&&!matchesAt(parts,first))first++;
  if(first>keys.length-parts.length)continue;
  matches.push({word,parts,first});
  cursor=first+parts.length;
 }
 // A timing belongs to a specific occurrence only when the full ordered
 // sequence gives it the same position in both directions.
 cursor=keys.length;
 for(let i=matches.length-1;i>=0;i--){
  const {word,parts,first}=matches[i];
  let last=cursor-parts.length;
  while(last>first&&!matchesAt(parts,last))last--;
  cursor=last;
  if(last!==first)continue;
  const span=(word.end-word.start)/parts.length;
  for(let k=0;k<parts.length;k++)Object.assign(result[first+k],{
   start:word.start+offset+span*k,end:word.start+offset+span*(k+1),estimated:parts.length>1,
  });
 }
 return result;
}
function spokenWordAt(words,time){
 return words.findLast(word=>!word.estimated&&time>=word.start&&time<word.end);
}
function norm(text){return String(text||'').normalize('NFKC').replace(/[’‘]/g,"'").trim().toLowerCase();}
export { tokens, timedWords, spokenWordAt };
