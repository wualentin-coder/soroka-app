const tokens=text=>[...String(text).matchAll(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)].map(m=>({text:m[0],at:m.index}));
function timedWords(text,start,end,words=[],offset=0){
 const list=tokens(text),total=list.reduce((n,w)=>n+Math.sqrt(w.text.length),0);let weight=0,cursor=0,ambiguous=false;
 const result=list.map(w=>{const a=start+(end-start)*weight/total;weight+=Math.sqrt(w.text.length);return{...w,start:a,end:start+(end-start)*weight/total,estimated:true};});
 for(const word of words){const parts=tokens(word.text||'');if(!parts.length||!Number.isFinite(word.start)||!Number.isFinite(word.end)||word.end<=word.start){ambiguous=true;continue;}const matches=[];
  for(let i=cursor;i<=list.length-parts.length;i++)if(parts.every((part,k)=>norm(part.text)===norm(list[i+k].text)))matches.push(i);
  if(!matches.length){ambiguous=true;continue;}if(ambiguous&&matches.length!==1)continue;const at=matches[0];ambiguous=false;cursor=at+parts.length;
  for(let k=0;k<parts.length;k++)Object.assign(result[at+k],{start:word.start+offset+(word.end-word.start)*k/parts.length,end:word.start+offset+(word.end-word.start)*(k+1)/parts.length,estimated:parts.length>1});
 }return result;
}
function norm(text){return String(text||'').normalize('NFKC').replace(/[’‘]/g,"'").trim().toLowerCase();}
export { tokens, timedWords };
