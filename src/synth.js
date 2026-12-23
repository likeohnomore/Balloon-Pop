(function synth(game){
const rate=44100, scores=[[0],[0,.17,.34,.51,.68,.85],[0,.122,.216,.29,.35,.406,.46,.51,.56]];
function render(style,scene,index=0,size=1){
 const times=scores[scene],out=new Float32Array(Math.ceil((times.at(-1)+.46)*rate));
 times.forEach((time,i)=>{
  const n=index+i,r=(1+.024*Math.sin(n*4))/(scene?[1,.79,1.15,.88,1.04,.81,1.13,.91,.78][i]:size);
  const hz=392*2**([0,2,4,7,9,12,14,16,19][n%9]/12),offset=Math.round(time*rate);
  const data=new Float32Array(Math.round(rate*[.19,.25,.44][style]));
  let seed=127+n*31,low=0,body=0,energy=0;
  for(let j=0;j<data.length;j++){
   const t=j/rate,x=(seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648-1;
   low+=.44*(x-low);body+=.095*(low-body);
   const snap=(low-body)*Math.exp(-t*135),tau=2*Math.PI;
   const sweep=(base,delta,k)=>Math.sin(tau*r*(base*t+delta*(1-Math.exp(-k*t))/k));
   let v;
   if(style===0){
    v=1.55*snap+body*1.35*Math.exp(-t*51)+.62*sweep(117,310,175)*Math.exp(-t*83)+.22*sweep(291,583,210)*Math.exp(-t*112);
   }else if(style===1){
    const p=tau*r*(186*t+6.6*(1-Math.exp(-92*t)));
    v=.53*snap+(.83*Math.sin(p)+.21*Math.sin(p*2.03))*Math.exp(-t*34)+.19*Math.sin(p*1.51)*Math.exp(-t*24);
   }else{
    const p=tau*hz*t;
    v=.5*snap+.6*sweep(164,410,129)*Math.exp(-t*53)+(.4*Math.sin(p)+.11*Math.sin(2.003*p)*Math.exp(-26*t)+.06*Math.sin(3.01*p))*Math.exp(-t*13);
   }
   v*=Math.min(1,t*2600,(data.length-j)/240);
   data[j]=v;energy+=v*v;
  }
  // Match energy per balloon, leaving extra headroom for cascades.
  const gain=Math.sqrt(rate*.00145/energy)*(scene===2?.8:1);
  for(let j=0;j<data.length;j++)out[offset+j]+=data[j]*gain;
 });
 return out.map(x=>Math.tanh(x));
}

function sample(key){
  const style=Math.floor(key/9),i=key%9;
  return render(style,0,i,[1,.79,1.15,.88,1.04,.81,1.13,.91,.78][i])
    .slice(0,Math.round(rate*[.19,.25,.44][style]));
}
if(game){
  game.Synth={rate,render,scores,sample,workerSource:()=> '('+synth.toString()+')(null);'};
  return;
}
// The same module runs as a short-lived worker, with no AudioContext.
self.onmessage=({data})=>{
  for(const key of data){
    const samples=sample(key);
    self.postMessage({key,samples},[samples.buffer]);
  }
  self.close();
};
})(typeof BalloonPop==='undefined'?null:BalloonPop);
