// Draws a billboard from its details. Shared by the maker and the swipe deck.
let x;
const INK='#1c1e1c';
const papers={lime:['#d3ef6f',INK],ice:['#bff1f5',INK],lilac:['#b7a5ff',INK],coral:['#ff7d66',INK],dark:[INK,'#d3ef6f']};
const washes={lime:'#4c8a2b',ice:'#1f7f8c',lilac:'#5b49b8',coral:'#b0452f',dark:'#45603a'}; // page colour that goes with each billboard
const glows={morning:'200,120,60',afternoon:'50,140,140',evening:'170,95,45',night:'80,130,40'}; // glow follows listening time, always over green
const times={morning:'Morning',afternoon:'Afternoon',evening:'Evening',night:'Late night'};
const font=(size,w=900)=>{x.font=`${w} expanded ${size}px Archivo,"Arial Black",sans-serif`};
// Heat-map planet: the city name seeds the pattern, so each city gets its own.
const heat=[[28,30,28],[255,110,85],[150,130,255],[205,245,250],[60,185,190],[170,150,255],[255,110,85]];
let planetKey,planet;
function getPlanet(city){
  if(planet&&planetKey===city)return planet;
  planetKey=city;let seed=7;for(const ch of city)seed=(seed*31+ch.codePointAt(0))>>>0;
  const r=(a,b)=>{let h=Math.imul(a,374761393)^Math.imul(b,668265263)^seed;h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/2**32};
  const noise=(u,v)=>{const a=Math.floor(u),b=Math.floor(v),s=t=>t*t*(3-2*t),p=s(u-a),q=s(v-b);return(r(a,b)*(1-p)+r(a+1,b)*p)*(1-q)+(r(a,b+1)*(1-p)+r(a+1,b+1)*p)*q};
  planet=document.createElement('canvas');planet.width=540;planet.height=200;
  const p=planet.getContext('2d'),im=p.createImageData(540,200);
  for(let j=0;j<200;j++)for(let i=0;i<540;i++){
    const n=noise(i/62,j/44)*.68+noise(i/23+50,j/17)*.32,t=Math.max(0,Math.min(5.99,(n-.36)*13)),k=Math.floor(t),m=t-k,o=(j*540+i)*4;
    for(let z=0;z<3;z++)im.data[o+z]=heat[k][z]*(1-m)+heat[k+1][z]*m;
    im.data[o+3]=255;
  }
  p.putImageData(im,0,0);return planet;
}
function wrap(text,max){
  const out=[];let line='';
  for(let word of text.split(/\s+/)){
    while(x.measureText(word).width>max){ // unbroken strings
      if(line){out.push(line);line=''}
      let n=word.length;while(n>1&&x.measureText(word.slice(0,n)).width>max)n--;
      out.push(word.slice(0,n));word=word.slice(n);
    }
    const t=line?line+' '+word:word;
    if(x.measureText(t).width>max){out.push(line);line=word}else line=t;
  }
  if(line)out.push(line);
  return out;
}
function drawBillboard(canvas,d){
  x=canvas.getContext('2d');
  const W=1080,H=+d.size||1350;
  if(canvas.width!==W)canvas.width=W;
  if(canvas.height!==H)canvas.height=H;
  const [bg,fg]=papers[d.paper],glow=glows[d.time],city=d.city||'Hey';
  const bx=60,bw=960,by=H===1920?270:130,bh=H===1920?1180:930,top=H-230,R=1150;
  if(d.clear)x.clearRect(0,0,W,H);else{x.fillStyle=INK;x.fillRect(0,0,W,H)} // clear on screen, solid in saved images
  const blob=(cx,cy,r,rgb,a)=>{const g=x.createRadialGradient(cx,cy,0,cx,cy,r);g.addColorStop(0,`rgba(${rgb},${a})`);g.addColorStop(1,`rgba(${rgb},0)`);x.fillStyle=g;x.fillRect(0,0,W,H)};
  blob(60,H*.35,700,'80,130,40',.5);blob(1020,H*.65,700,glow,.45);
  // planet with a glowing rim
  const rim=x.createRadialGradient(540,top+R,R-10,540,top+R,R+190);
  rim.addColorStop(0,`rgba(${glow},.85)`);rim.addColorStop(1,`rgba(${glow},0)`);x.fillStyle=rim;x.fillRect(0,0,W,H);
  x.save();x.beginPath();x.arc(540,top+R,R,0,7);x.clip();x.drawImage(getPlanet(city),0,top,W,400);x.restore();
  // posts, catwalk, frame, lamps
  x.fillStyle='#090a09';
  for(const px of [250,790])x.fillRect(px,by+bh,40,top+75-by-bh);
  x.fillRect(bx-25,by+bh+34,bw+50,12);
  for(let i=0;i<9;i++)x.fillRect(bx+i*119,by+bh,6,40);
  x.fillRect(bx-14,by-14,bw+28,bh+28);
  x.fillStyle=bg;x.fillRect(bx,by,bw,bh);
  x.fillStyle='rgba(0,0,0,.08)'; // pasted sheets
  for(let i=1;i<4;i++)x.fillRect(bx+i*240,by,3,bh);
  x.fillRect(bx,by+bh/2,bw,3);
  for(const lx of [220,540,860]){
    x.fillStyle='#090a09';x.fillRect(lx-4,by-62,8,52);x.fillRect(lx-42,by-72,84,18);
    const l=x.createRadialGradient(lx,by-20,10,lx,by-20,380),a=d.paper==='dark'?.18:.5;
    l.addColorStop(0,`rgba(255,255,235,${a})`);l.addColorStop(1,'rgba(255,255,235,0)');x.fillStyle=l;x.fillRect(bx,by,bw,bh);
  }
  if(d.url){ // owner's plate, hung under the board like a real billboard
    font(38,800);const pw=x.measureText(d.url).width+56,py=by+bh+22;
    x.fillStyle='#090a09';x.fillRect(540-pw/2,py,pw,66);
    x.fillStyle='#d3ef6f';x.textBaseline='alphabetic';x.textAlign='center';x.fillText(d.url,540,py+46);
  }
  // message
  const left=bx+50,max=bw-100,col=max/2;
  const facts=d.plain?[]:[['Age',d.age],['Star sign',d.sign],['Usually listens',d.timeText||times[d.time]],['Joined',d.joined]].filter(v=>v[1]);
  const me=[d.mycity,d.myage].filter(Boolean).join(', ');
  const foot=[me&&`Does your card say ${me}?`,d.handle&&`Find me: ${d.handle}`].filter(Boolean);
  font(42,800);
  const footLines=foot.flatMap(t=>wrap(t,max)),footH=footLines.length?footLines.length*54+48:0;
  let s=H===1920?1.35:1.1,items,total;
  do{
    items=[];let y=0;
    const add=(text,z,w,px=left)=>items.push([text,px,y+z*.8,z,w]);
    font(100);let z=Math.min(230*s,100*max/x.measureText(city).width),lines=[city];
    if(z<100*s&&/\s/.test(city)){z=100*s;font(z);lines=wrap(city,max)}
    for(const l of lines){add(l,z,900);y+=z}
    y+=14*s;z=100*s;font(z);
    for(const l of wrap(d.message||'Are you my audio twin?',max)){add(l,z,900);y+=z*1.02}
    y+=44*s;
    font(100,800);const vz=Math.min(54*s,...facts.map(v=>100*(col-44)/x.measureText(v[1]).width)); // one size for every clue
    for(let i=0;i<facts.length;i+=2){
      let rowH=0;
      facts.slice(i,i+2).forEach(([k,v],n)=>{
        const px=left+n*col;add(k,34*s,500,px);
        const keep=y;
        y+=42*s;add(v,vz,800,px);y=keep;rowH=118*s;
      });
      y+=rowH;
    }
    if(d.shared){z=40*s;font(z,700);for(const l of wrap(`We share ${d.shared}`,max)){add(l,z,700);y+=z*1.15}}
    total=y;s-=.04;
  }while(total>bh-footH-80&&s>.3);
  const y0=by+(bh-footH-total)/2;
  x.fillStyle=fg;x.textBaseline='alphabetic';x.textAlign='left';
  for(const [t,px,y,z,w] of items){font(z,w);x.fillText(t,px,y0+y)}
  if(footH){
    x.fillRect(bx,by+bh-footH,bw,footH);
    x.fillStyle=bg;font(42,800);footLines.forEach((l,i)=>x.fillText(l,left,by+bh-footH+62+i*54));
  }
  canvas.setAttribute('aria-label',`Billboard: ${city}. ${d.message||'Are you my audio twin?'} ${facts.map(v=>v.join(': ')).join('. ')}. ${d.shared?`We share ${d.shared}. `:''}${foot.join(' ')}${d.url?` ${d.url}`:''}`);
}
function loadBillboardFonts(text){
  return Promise.all([500,700,800,900].map(w=>document.fonts.load(`${w} expanded 100px Archivo`,text))).catch(()=>{});
}
