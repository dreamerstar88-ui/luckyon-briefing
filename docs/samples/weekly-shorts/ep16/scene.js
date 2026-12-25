// ===== 넘버뷰 주간 되감기 v3 — 35초 =====
// 30초 판에서 훅이 너무 빨리 지나가 읽히지 않는다는 지적을 받아 늘렸다.
// 늘린 5초 중 2.4초를 훅에, 2.0초를 되감기에, 나머지를 정답·요약에 나눠 줬다.
const W=1080,H=1920,FPS=30;
const HOOK=[0,5.0], REPLAY=[5.0,27.9], ANSWER=[27.9,32.0], SUMM=[32.0,35.0];
const DUR=35.0;
// 훅 연출: 문구를 다 띄운 뒤 HOLD 만큼 세워 두고 다음으로 넘어간다.
// 등장 동작은 [0, 등장창] 안에서 끝나고, 나머지는 전부 정지 시간이다.
const HOOK_HOLD=1.95;
const HOOK_RV=(HOOK[1]-HOOK[0])-HOOK_HOLD;   // 등장창 = 3.05초
const hs=t=>t/3.05*HOOK_RV;                  // 3.05초 기준 대본을 등장창에 맞춘다
// 겉모습은 «오려 붙인 종이»(2026-12-25 대표 결정): 날마다 다른 색종이가 주가 선대로 오려져 이어진다.
// PAL(그 주 바탕색 bg · fold 와 글자색 ink)은 render.mjs 가 palette.mjs 로 계산해 이 파일 앞에 넣는다.
const C={...PAL.ink,line:PAL.ink.text,rule:'rgba(20,32,74,.20)',shade:'rgba(255,203,61,.42)',sep:'rgba(20,32,74,.30)'};
// 그래프 칸은 y 654~1420(높이 766). 같은 날 〔글씨는 그대로 두고 그래프를 키워 달라〕로 566 에서 키웠다.
const keyCol=k=>k==='hi'?C.flat:C[k];        // 매니페스트의 'hi' 는 «거의 안 움직임»(±0.05% 미만). 강조색 C.hi(파랑)와 다른 색이다
const CX=60,CW=960,CY=700,CH=700;
const FOLD_Y=1526;                           // 아래쪽 종이가 접혀 시작하는 자리(그래프 안내 줄과 영어 줄 사이)
let BARS=[],EVENTS=[],DAYS=[],BGC=null,LO=0,HI=1,SCHED=[],STATS={};
// 회차마다 달라지는 문구·보기는 전부 render 쪽에서 넣는다.
// 예전에는 '5분봉 1,179개', 'Peak 29,571 …' 처럼 1회차 값이 코드에 박혀 있어
// 회차가 바뀌어도 그대로 남았다.
let COPY={},QUIZ={opts:[],ans:2};
// 매니페스트 video.hold_mode='equal' 이면 사건마다 같은 정지 시간(video.holds)을 받는다(8회차, 대표 결정).
let FIXED_HOLDS=null;
// 주식시장 휴장일·단축 마감(12회차 추수감사절 — 목 휴장, 금 13:00 마감). 선물 봉은 있어도 정규장 음영을 칠하지 않거나 마감 시각에서 끊는다.
let CLOSED_DAYS=[],EARLY_CLOSE={};
// 요일은 날짜에서 직접 뽑는다. 예전에는 ['월'..'금'] 을 순서로 꺼내 써서
// 휴장일이 낀 주에 요일이 하루씩 밀렸다(2회차 9/7 노동절).
const WD='일월화수목금토';
const dowOf=d=>WD[new Date(d+'T00:00:00Z').getUTCDay()];

const easeOut=t=>1-Math.pow(1-t,3);
const clamp01=t=>Math.max(0,Math.min(1,t));
const seg=(t,a,b)=>clamp01((t-a)/(b-a));
const fmt=n=>Math.round(n).toLocaleString('en-US');
const pct=(v,d=2)=>(v>=0?'+':'')+v.toFixed(d)+'%';

function rr(ctx,x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();}
function txt0(ctx,s,x,y,font,col,align='left',ls=''){ctx.save();ctx.font=font;ctx.fillStyle=col;ctx.textAlign=align;ctx.textBaseline='alphabetic';if(ls)ctx.letterSpacing=ls;ctx.fillText(s,x,y);ctx.restore();}

// ── 숫자 자릿수 폭 고정: 0~9 를 같은 칸에 그린다 (표 숫자 효과)
function numT0(ctx,s,x,y,font,col,align='left',ls=''){
  ctx.save();ctx.font=font;if(ls)ctx.letterSpacing=ls;ctx.textBaseline='alphabetic';ctx.textAlign='left';ctx.fillStyle=col;
  let dw=0;for(const d of '0123456789')dw=Math.max(dw,ctx.measureText(d).width);
  const chars=[...s];const isD=c=>c>='0'&&c<='9';
  let total=0;for(const c of chars)total+=isD(c)?dw:ctx.measureText(c).width;
  let cx=align==='right'?x-total:(align==='center'?x-total/2:x);
  for(const c of chars){
    if(isD(c)){const w=ctx.measureText(c).width;ctx.fillText(c,cx+(dw-w)/2,y);cx+=dw;}
    else{ctx.fillText(c,cx,y);cx+=ctx.measureText(c).width;}
  }
  ctx.restore();return total;
}

// 세로쓰기: 글자를 똑바로 세운 채 위에서 아래로 쌓는다
function vtext(ctx,str,x,y,font,col,lh){
  ctx.save();ctx.font=font;ctx.fillStyle=col;ctx.textAlign='center';ctx.textBaseline='middle';
  let k=0;
  for(const ch of str){ if(ch===' '){k+=0.45;continue;} ctx.fillText(ch,x,y+k*lh); k+=1; }
  ctx.restore();
}
function vtextH(str,lh){let k=0;for(const ch of str){k+=(ch===' ')?0.45:1;}return k*lh;}

const Y=v=>CY+CH-(v-LO)/(HI-LO)*CH;
const X=i=>CX+i/(BARS.length-1)*CW;

function buildSchedule(){
  // 사건 수는 주마다 다르다(휴장일). 멈춰 서는 총 시간을 7.2초로 두고 건수로 나눈다.
  const total=REPLAY[1]-REPLAY[0], N1=BARS.length-1, MINHOLD=0.6;
  // 사건 하나가 화면에 머무는 시간 = 그 사건의 정지 시간 + 다음 사건까지 그리는 시간.
  // 정지 시간을 똑같이 주면 이 값이 크게 벌어진다. 같은 날 08:30·10:00 처럼 붙은 쌍은
  // 앞 사건이 1.7초, 멀리 떨어진 사건은 5.3초가 된다. 하필 붙은 쌍의 앞이 2회차 정답이었다.
  //
  // 정지 시간 예산 9.0초와 그리는 시간 12.2초는 그대로 둔다(그림 속도가 달라지면 안 된다).
  // 고친 건 예산을 나누는 방법이다. 옛날에는 일단 나눠 준 뒤 예산을 넘으면 여유 있는
  // 쪽에서 비례해 깎았는데, 그러면 붙어 있는 사건이 계속 얇아졌다. 이제는 "물채우기" 로
  // 낮은 곳부터 채운다 — 머무는 시간이 가장 짧은 사건을 끌어올리는 방향이다.
  // 2회차 6개에서 최소 노출 2.83->2.89초, 3회차 7개에서 2.47->2.62초. 최대 노출은 그대로.
  //
  // 8회차(사건 8개)는 대표 결정으로 사건마다 같은 정지 시간을 준다(«각 사건 마다 멈춤 시간을 동일하게»,
  // 1.275초 × 8 = 10.2초). 그때는 예산이 정지 시간의 합이 되고 물채우기를 하지 않는다.
  const budget=FIXED_HOLDS?FIXED_HOLDS.reduce((a,b)=>a+b,0):9.0, drawT=total-budget;
  const gap=EVENTS.map((e,k)=>((k<EVENTS.length-1?EVENTS[k+1].i:N1)-e.i)/N1*drawT);
  // holds[k]=max(MINHOLD, L-gap[k]) 의 합이 예산과 같아지는 수위 L 을 이분 탐색으로 찾는다
  let lo=MINHOLD, hi=budget+Math.max(...gap)+1;
  for(let p=0;p<60;p++){
    const L=(lo+hi)/2;
    if(gap.reduce((a,g)=>a+Math.max(MINHOLD,L-g),0)>budget) hi=L; else lo=L;
  }
  const L=(lo+hi)/2, holds=FIXED_HOLDS?FIXED_HOLDS.slice():gap.map(g=>Math.max(MINHOLD,L-g));
  const segs=[];let prev=0,t=0;
  EVENTS.forEach((ev,k)=>{
    const d=(ev.i-prev)/(BARS.length-1)*drawT;
    segs.push({t0:t,t1:t+d,i0:prev,i1:ev.i,hold:false});t+=d;
    segs.push({t0:t,t1:t+holds[k],i0:ev.i,i1:ev.i,hold:true});t+=holds[k];
    prev=ev.i;
  });
  const n=(BARS.length-1)-prev;
  segs.push({t0:t,t1:t+n/(BARS.length-1)*drawT,i0:prev,i1:BARS.length-1,hold:false});
  SCHED=segs;
}
function progressAt(rt){
  for(const s of SCHED){if(rt<=s.t1)return {i:Math.round(s.i0+(s.i1-s.i0)*clamp01((rt-s.t0)/Math.max(.001,s.t1-s.t0))),seg:s};}
  const l=SCHED[SCHED.length-1];return {i:l.i1,seg:l};
}

function brand(ctx,a=1){
  ctx.save();ctx.globalAlpha=a;ctx.font='700 30px PD';ctx.textAlign='left';
  ctx.fillStyle=C.brand;ctx.fillText('luckyon',56,1668);
  const w=ctx.measureText('luckyon').width;
  ctx.fillStyle=C.sub;ctx.fillText(' 넘버뷰 · 이번 주 나스닥',56+w,1668);
  txt(ctx,'나스닥100 선물 5분봉 · 시각은 한국시간 · 투자 권유가 아닙니다',56,1716,'500 26px PD',C.dim);
  ctx.restore();
}
function dayShade(ctx){
  ctx.save();
  for(const d of DAYS){
    if(CLOSED_DAYS.includes(d))continue;
    const a=BARS.findIndex(x=>x.d===d+' 09:30');let b=BARS.findIndex(x=>x.d===d+' '+(EARLY_CLOSE[d]||'16:00'));
    // 마감 봉이 없으면 그날 마지막 봉에서 끊는다. 예전에는 차트 끝까지 칠했다 — 16:00 봉이 없는 날이
    // 금요일(창 끝)뿐이라 드러나지 않았는데, 12회차 목요일(16:00 봉 없음)에서 음영이 차트 끝까지 번진다.
    if(b<0){for(let i=BARS.length-1;i>=0;i--)if(BARS[i].d.startsWith(d)){b=i;break;}}
    if(a<0||b<0)continue;
    ctx.fillStyle=C.shade;rr(ctx,X(a),CY,X(b)-X(a),CH,6);ctx.fill();
  }
  ctx.strokeStyle=C.sep;ctx.lineWidth=2;ctx.setLineDash([6,8]);
  for(let k=1;k<DAYS.length;k++){
    let i=BARS.findIndex(x=>x.d.startsWith(DAYS[k]));
    if(i>0){ctx.beginPath();ctx.moveTo(X(i),CY);ctx.lineTo(X(i),CY+CH);ctx.stroke();}
  }
  ctx.setLineDash([]);ctx.restore();
}
// ── 지나간 사건은 그래프에 세로선으로 남긴다
// 가까이 붙은 사건은 위아래로 엇갈리게 놓는다.
// 같은 날 08:30 과 10:00 은 5분봉으로 18칸, 화면에서는 19px 밖에 안 떨어져 있어
// 배지도 라벨 상자도 그대로 겹친다. 사건이 6개가 되면서 두 쌍이 그렇게 됐다.
const MINX=90, LH_=31, PADX_=14, PADY_=12, BW_=PADX_*2+26;
// 사건이 멈출 때 커서에 두르는 원. 바깥 반지름은 선 두께(4)의 절반을 더한 34px 이다.
// 상자는 사건 세로선에서 16px 떨어져 서는데 원은 34px 까지 퍼진다. 4회차 표본에서
// 1번 사건이 멈춘 0.6초 동안 원이 «시카고지수» 상자 왼쪽 테두리를 덮었다.
const RING_R=32, RING_OUT=RING_R+2;
// 라벨 상자 하나의 x 범위와 높이. side 가 -1 이면 세로선 왼쪽, +1 이면 오른쪽.
// off 는 사건 세로선에서 상자까지의 거리. 보통 16px, 원을 피해야 하면 원 바깥으로 물린다.
function boxOf(ev,side,off=16){
  const x=X(ev.i), h=vtextH(ev.tag,LH_), box=h+PADY_*2;
  const right=x+off, left=x-off-BW_;
  let bx = side<0 ? left : right;
  // 그림 영역 안에만 있으면 된다. 예전 한계(CX+CW-40)가 너무 빡빡해서, 오른쪽 끝 사건의
  // 상자가 왼쪽으로 튕기며 짝꿍 상자와 같은 자리에 겹쳤다.
  if(bx+BW_>CX+CW-4)bx=left;
  if(bx<CX+4)bx=right;
  return {bx,box};
}
// 그 상자를 위/아래에 뒀을 때 주가 선과 얼마나 떨어지는가 (음수면 선이 상자를 지난다)
function clearOfAt(ev,top,bx,dy=0){
  // dy: 위아래로 쌓은 상자의 밀림(위 자리면 아래로, 아래 자리면 위로). 9회차에 쌓기를 넣으며 더했다.
  const box=vtextH(ev.tag,LH_)+PADY_*2+dy;
  let hi=1e9,lo=-1e9;
  for(let j=0;j<BARS.length;j++){const xj=X(j);if(xj<bx-4||xj>bx+BW_+4)continue;
    const yj=Y(BARS[j].c);if(yj<hi)hi=yj;if(yj>lo)lo=yj;}
  if(hi>lo)hi=lo=Y(BARS[ev.i].c);
  // 사건이 멈출 때의 원도 장애물로 본다. 이 상자가 떠 있는 동안 멈추는 사건(자기 자신과
  // 뒤의 사건)의 원 가운데, 상자의 가로 구간에 닿는 것의 위아래 끝을 넣는다.
  for(const e of EVENTS){if(e.i<ev.i)continue;
    const ex=X(e.i);if(ex+RING_OUT<bx-4||ex-RING_OUT>bx+BW_+4)continue;
    const ey=Y(BARS[e.i].c);if(ey-RING_OUT<hi)hi=ey-RING_OUT;if(ey+RING_OUT>lo)lo=ey+RING_OUT;}
  return top ? hi-(CY+14+box) : (CY+CH-box-14)-lo;
}
// 붙어 있는 사건을 «무리» 로 묶는다. 예전에는 두 개짜리 쌍만 다뤄서, 셋이
// 연달아 붙으면 뒤의 둘이 같은 쪽으로 배정돼 그대로 포개졌다. 3회차가 그랬다 —
// 소매판매(08:30)·금리결정(14:00)·기자회견(14:30) 이 각각 53.8px, 4.9px 간격이라
// 금리 결정 라벨이 기자회견 라벨 밑에 통째로 깔려 화면에서 사라졌다.
function clusters(){
  const out=[]; let cur=[0];
  for(let k=1;k<EVENTS.length;k++){
    if(X(EVENTS[k].i)-X(EVENTS[k-1].i)<MINX) cur.push(k);
    else { out.push(cur); cur=[k]; }
  }
  out.push(cur); return out;
}
// 미국 정규장(09:30~16:00 ET)을 한국시간으로. 서머타임이면 «밤 10:30~새벽 5:00», 아니면 «밤 11:30~새벽 6:00».
// 9회차까지는 서머타임 값이 글자로 박혀 있어 11월(표준시) 주에 한 시간 틀렸다. 그 주 첫 09:30 봉의 한국 시각으로 잰다.
function regKst(){
  const b=BARS.find(x=>x.d.slice(11)==='09:30'); if(!b||!b.kst) return '';
  const [hh,mm]=b.kst.slice(-5).split(':').map(Number), s=hh*60+mm, e=(s+390)%1440;
  const f=m=>{const h=Math.floor(m/60),mi=m%60,ap=h<7?'새벽':(h<12?'오전':(h<18?'오후':'밤'));return `${ap} ${h>12?h-12:h}:${String(mi).padStart(2,'0')}`;};
  return `한국 ${f(s)}~${f(e)}`;
}
function eventSlots(){
  const pair=[],place=[],side=[],bxs=[],bys=[],bcx=[];
  for(let k=0;k<EVENTS.length;k++){pair.push(false);side.push(1);place.push(true);bxs.push(null);bys.push(0);bcx.push(X(EVENTS[k].i));}
  const H=k=>vtextH(EVENTS[k].tag,LH_)+PADY_*2;
  const yOf=(k,top)=>top?CY+14+bys[k]:CY+CH-H(k)-14-bys[k];
  // 이미 놓은 상자와의 가로 틈(높이가 겹치는 것만 본다). 겹치면 음수.
  const placed=[];
  const boxGap=(k,bx,top)=>{let g=1e9;const y0=yOf(k,top),y1=y0+H(k);
    for(const q of placed){const q0=yOf(q.k,q.top),q1=q0+H(q.k);if(y1<=q0||q1<=y0)continue;
      g=Math.min(g,bx+BW_<=q.bx?q.bx-(bx+BW_):(q.bx+BW_<=bx?bx-(q.bx+BW_):-Math.min(bx+BW_-q.bx,q.bx+BW_-bx)));}
    return g;};
  // 남의 사건 세로선과의 가로 틈(자기 선은 뺀다)
  const lineGap1=(bx,self)=>{let g=1e9;for(const e of EVENTS){if(e===self)continue;const x=X(e.i);
    g=Math.min(g,x<bx?bx-x:(x>bx+BW_?x-bx-BW_:-Math.min(x-bx,bx+BW_-x)));}return g;};
  const CL=clusters();
  // 1) 몰린 사건부터 놓는다(자리가 더 좁다).
  //    상자는 가로로 나란히 편다(서로 BW_+10 간격). 상자 줄을 어디에 둘지는 사건 세로선을 피해서
  //    고른다 — ① 무리 오른쪽 끝 선 바깥 ② 왼쪽 끝 선 바깥 ③ 가운데 순으로 보고, 모든 사건
  //    세로선과 10px 이상 떨어지는 첫 자리를 쓴다. 4회차 금요일 두 사건(18봉 · 12.7px 간격)을
  //    가운데 두었더니 ⑤ 점선이 두 상자 사이 2~3px 틈에 끼었고 ⑥ 상자는 제 세로선 위에 얹혔다
  //    (2026-09-26 독립 검증에서 발견).
  for(const cl of CL.filter(c=>c.length>1)){
    const STEP=BW_+10, BLK=cl.length*STEP-10;
    const xs=cl.map(k=>X(EVENTS[k].i));
    const lo=Math.min(...xs), hi=Math.max(...xs), mid=(lo+hi)/2;
    const lineGap=(l)=>{let g=1e9;for(const e of EVENTS){const x=X(e.i);for(let n=0;n<cl.length;n++){
      const b0=l+n*STEP,b1=b0+BW_;g=Math.min(g,x<b0?b0-x:(x>b1?x-b1:-Math.min(x-b0,b1-x)));}}return g;};
    const inside=(l)=>l>=CX+4&&l+BLK<=CX+CW-4;
    const cands=[hi+16, lo-16-BLK, Math.min(Math.max(mid-BLK/2,CX+4),CX+CW-4-BLK)];
    let left=cands.find(l=>inside(l)&&lineGap(l)>=10);
    // 세 자리가 다 막히면 먼저 «위아래로 쌓기» 를 본다 — 상자들을 무리 왼쪽 끝 선 바로 왼쪽(또는 오른쪽 끝 선 바로
    // 오른쪽) 한 줄에 위아래로 쌓는다. 나란히 펼 자리가 없을 때 상자가 제 선에서 멀리 밀려나지 않게 하려는 것이다.
    // 9회차: 금 08:30·10:00 무리의 상자가 목 19:00 선 너머 200px 왼쪽까지 밀려나 순서가 뒤집혀 보였다.
    if(left===undefined){
      const GAPY=8, tot=cl.reduce((a,k)=>a+H(k),0)+GAPY*(cl.length-1);
      const colGap=(l)=>{let g=1e9;for(const e of EVENTS){const x=X(e.i);g=Math.min(g,x<l?l-x:(x>l+BW_?x-l-BW_:-Math.min(x-l,l+BW_-x)));}return g;};
      for(const col of [lo-16-BW_, hi+16]){
        if(!(col>=CX+4&&col+BW_<=CX+CW-4)||colGap(col)<10)continue;
        if(tot>CH-28)continue;
        let acc=0;const dys=cl.map(k=>{const d=acc;acc+=H(k)+GAPY;return d;});
        // 위·아래 중 주가 선과 원에서 더 먼 쪽(쌓은 덩어리 전체가 들어가는지 본다)
        const fit=(top)=>Math.min(...cl.map((k,n)=>clearOfAt(EVENTS[k],top,col,dys[n])));
        const top=fit(true)>=fit(false);
        if(fit(top)<8)continue;
        const BD=42, span=(cl.length-1)*BD, c0=Math.max(CX+18,Math.min(mid-span/2,CX+CW-18-span));
        cl.forEach((k,n)=>{pair[k]=true;bxs[k]=col;bys[k]=dys[n];side[k]=col<X(EVENTS[k].i)?-1:1;bcx[k]=c0+n*BD;place[k]=top;placed.push({k,bx:col,top});});
        left=null;break;
      }
      if(left===null)continue;
      left=undefined;
    }
    // 그래도 안 되면 무리 바깥으로 2px 씩 밀며 처음으로 비는 자리를 찾는다(가까운 쪽 먼저).
    // 9회차: 금 08:30·10:00 무리(14px 간격)가 화면 오른쪽 끝에 붙어 있고 왼쪽 124px 에 목 19:00 선이
    // 있어서, 왼쪽 바로 바깥은 그 선에 걸리고 가운데는 제 선 위에 얹혔다.
    if(left===undefined){
      for(let d=2;d<CW;d+=2){
        const a=lo-16-BLK-d, b=hi+16+d;
        if(inside(a)&&lineGap(a)>=10){left=a;break;}
        if(inside(b)&&lineGap(b)>=10){left=b;break;}
      }
    }
    if(left===undefined)left=cands.filter(inside).sort((a,b)=>lineGap(b)-lineGap(a))[0]??cands[2];
    // 번호 원은 위아래로 쌓지 않고 옆으로 벌린다(원 지름 34 + 8). 예전에는 둘째 원을 46px 올리고
    // 제 세로선까지 줄을 내렸는데, 두 선이 원 반지름(17)보다 가까우면 그 줄이 첫째 원을 가로질렀다.
    const BD=42, span=(cl.length-1)*BD;
    const c0=Math.max(CX+18,Math.min(mid-span/2,CX+CW-18-span));
    cl.forEach((k,n)=>{pair[k]=true;bxs[k]=left+n*STEP;side[k]=bxs[k]<X(EVENTS[k].i)?-1:1;bcx[k]=c0+n*BD;});
    // 무리는 위아래를 한 덩어리로 정한다. 따로 정하면 상자들이 엇갈려 읽기 나빠진다.
    const up=cl.reduce((a,k)=>a+clearOfAt(EVENTS[k],true,bxs[k]),0);
    const dn=cl.reduce((a,k)=>a+clearOfAt(EVENTS[k],false,bxs[k]),0);
    cl.forEach(k=>{place[k]=up>=dn;placed.push({k,bx:bxs[k],top:place[k]});});
  }
  // 2) 홀로 선 사건. 세로선 오른쪽에 붙여(16px) 위·아래 중 여유가 큰 쪽에 세우는 게 기본이다.
  //    그 자리가 «주가 선·멈출 때의 원과 8px · 다른 상자와 8px · 남의 세로선과 10px» 를 못 지키면
  //    왼쪽에 붙여 보고, 그래도 안 되면 원 바깥(RING_OUT+12)으로 물린다. 다 안 되면 가장 덜 나쁜 자리.
  //    4회차 1번 사건은 오른쪽에서 아래는 원에(-18px), 위는 주가 선에(-59px) 걸렸고, 몰린 사건의
  //    상자 줄을 왼쪽으로 옮기자 4번 상자와 겹쳤다(상자끼리는 안 재고 있었다).
  for(const cl of CL.filter(c=>c.length===1)){
    const k=cl[0],ev=EVENTS[k];
    let best=null,bestScore=-1e9;
    for(const [off,sd] of [[16,1],[16,-1],[RING_OUT+12,1],[RING_OUT+12,-1]]){
      const bx=boxOf(ev,sd,off).bx; let pick=null;
      for(const top of [true,false]){
        const c=clearOfAt(ev,top,bx), bg=boxGap(k,bx,top), lg=lineGap1(bx,ev);
        const score=Math.min(c-8,bg-8,lg-10);
        if(score>=0&&(!pick||c>pick.c))pick={c,top,bx};
        if(score>bestScore){bestScore=score;best={c,top,bx};}
      }
      if(pick){best=pick;break;}
    }
    place[k]=best.top;bxs[k]=best.bx;side[k]=best.bx<X(ev.i)?-1:1;placed.push({k,bx:best.bx,top:best.top});
  }
  return {pair,place,side,bxs,bys,bcx};
}
function eventLines(ctx,upto,mode){
  ctx.save();
  // 바깥에서 준 투명도를 덮어쓰면 요약이 사라져도 배지·라벨만 남아 루프 카드 위에 얹힌다.
  const A=ctx.globalAlpha;
  if(mode==='lines'){ctx.save();SK.area(ctx,upto);ctx.restore();}
  const {place:PLACE,side:SIDE,bxs:BXS,bcx:BCX,bys:BYS}=eventSlots();
  for(let k=0;k<EVENTS.length;k++){
    const ev=EVENTS[k];
    if(ev.i>upto)continue;
    const x=X(ev.i);
    if(mode==='lines'){
      ctx.globalAlpha=A*.55;ctx.strokeStyle=ev.col;ctx.lineWidth=2.5;ctx.setLineDash([7,7]);
      ctx.beginPath();ctx.moveTo(x,CY);ctx.lineTo(x,CY+CH);ctx.stroke();ctx.setLineDash([]);
      continue;
    }
    // 번호 배지. 몰린 사건은 옆으로 벌려 두고(eventSlots 의 bcx), 제 세로선 윗끝까지 짧은 줄로 잇는다.
    const by0=CY-20, bxc=BCX[k];
    ctx.globalAlpha=A;
    if(Math.abs(bxc-x)>2){ctx.strokeStyle=ev.col;ctx.lineWidth=2;ctx.globalAlpha=A*.6;
      ctx.beginPath();ctx.moveTo(bxc,by0+17);ctx.lineTo(x,CY);ctx.stroke();ctx.globalAlpha=A;}
    SK.badge(ctx,bxc,by0,17,ev.col,k+1);
    // 세로 글씨 (주가 선 아래에 깐다 — polyline 보다 먼저 그린다)
    const LH=31, PADX=14, PADY=12, BW=PADX*2+26;
    const h=vtextH(ev.tag,LH);
    const bx=BXS[k]!=null?BXS[k]:boxOf(ev,SIDE[k]).bx;
    // 선이 라벨을 덮어 글자가 안 보이던 자리를 피한다. 상자가 덮는 x 구간에서 선의
    // 가장 높은 점과 가장 낮은 점을 보고, 위아래 중 여유가 큰 쪽에 세운다.
    // 사건 봉의 종가 한 점만 보면 바로 뒤 스파이크가 상자를 뚫고 지나간다.
    // 자리는 전체 봉 기준으로 한 번 정한다 — 그래야 선이 다가와도 상자가 안 움직인다.
    const box=h+PADY*2;
    const by = PLACE[k] ? CY+14+BYS[k] : CY+CH-box-14-BYS[k];
    // 바탕은 불투명하게 칠한다. .86 이었을 때 «주간 시가» 점선이 상자 5개 안으로 비쳐 보였다(4회차 검증).
    ctx.globalAlpha=A;SK.tag(ctx,bx,by,BW,h+PADY*2,ev.col);
    ctx.globalAlpha=A;
    vtext(ctx,ev.tag,bx+PADX+13,by+PADY+LH/2,'700 29px PD',ev.col,LH);
  }
  ctx.restore();
}
function dayAxis(ctx){
  ctx.save();
  // 요일 이름은 그 요일 칸(구분선과 구분선 사이)의 실제 가운데에 찍는다. 예전에는 폭을
  // 요일 수로 똑같이 나눴는데, 칸마다 봉 수가 달라 이름이 구분선을 걸치기도 했다.
  // (4회차 첫 판에서 창을 일요일 저녁부터로 잘못 잡았을 때 월요일 칸만 넓어져 더 틀어졌다. 지금 창은 월 04:00 부터다.)
  DAYS.forEach((d,i)=>{
    const a=i===0?0:BARS.findIndex(x=>x.d.startsWith(d));
    const b=i<DAYS.length-1?BARS.findIndex(x=>x.d.startsWith(DAYS[i+1])):BARS.length-1;
    const cx=(X(Math.max(0,a))+X(Math.max(0,b)))/2;
    numT(ctx,d.slice(5).replace('-','/')+' '+dowOf(d),cx,CY+CH+60,'700 32px PD',C.muted,'center');
  });
  // «미국 날짜» 가 아니라 «미국 거래일» 이다. 창이 월 04:00 부터라 일요일 봉은 없다.
  txt(ctx,`가로축은 미국 거래일 · ${COPY.answerMark==='regdays'?'색칠한':'노란'} 구간은 미국 정규장(${regKst()})`,56,CY+CH+106,'500 27px PD',C.dim);
  ctx.restore();
}
// ── 주간 시가 기준선(시작점 선). 모든 회차에 긋는다(2026-12-25 대표 결정 — 그 전에는 COPY.openLine 인 회차만).
// 색종이 위 · 주가 선 아래에 그린다. 이름표는 값까지 넣고, 자리가 없는 주에는 값을 빼서 짧게 쓴다.
// 2회차 그리기 코드에 있던 것을 가져왔다(그 회차는 질문이 바뀌어 부르지 않았다).
// 이름표 자리는 사건 커서·세로 라벨 상자·주가 선을 전부 피해서 고른다(지침 5-6).
// 2회차 판은 세로 라벨 상자의 x 만 보고 막았는데, 3회차부터 라벨이 무리 지어 가로로
// 펴지고 위·아래 어느 쪽에도 선다. 그래서 eventSlots() 로 실제 상자 자리(x·y)를 받아 온다.
// 이름표는 짧게 «주간 시가» 로 쓴다. 4회차에서 «시가 29,947»(186px)을 넣었더니 세로 라벨
// 상자 6개가 전부 선 높이에 서 있어 들어갈 빈 칸이 한 군데도 없었고, 계산이 맨 왼쪽으로
// 떨어져 주가 선 시작과 «시카고지수» 상자에 겹쳤다. «주간» 을 붙인 건 그냥 «시가» 면
// 그날 시가로 읽힐 수 있어서다. 폭은 글자를 재서 정한다.
const OPEN_LABEL='주간 시가', OPEN_FONT='800 30px PD';
// 기준선 값과 이름표는 매니페스트가 바꿀 수 있다(6회차: «이전 최고가» 선). 안 적으면 주간 시가.
const refV=()=>COPY.refValue!=null?+COPY.refValue:BARS[0].o;
const refLabel=()=>(COPY.refLabel||OPEN_LABEL)+' '+fmt(refV());
// 사상 최고가를 새로 쓴 봉(고가가 그때까지의 최고가를 넘은 봉)에 점을 찍는다(COPY.athDots, 6회차).
// 질문 은행 athbars 와 같은 계산이다 — 시작 기준은 창 이전 최고가(refValue).
let ATH=null;
function athIdx(){if(ATH)return ATH;ATH=[];let m=+COPY.refValue;BARS.forEach((b,i)=>{if(b.h>m){ATH.push(i);m=b.h;}});return ATH;}
// 라벨 상자보다 먼저 그린다 — 상자와 겹치는 점은 상자 밑으로 들어가 글자를 가리지 않는다.
function athDots(ctx,upto){
  if(!COPY.athDots)return;
  ctx.save();ctx.fillStyle=C.hi;
  for(const i of athIdx()){if(i>upto)break;ctx.beginPath();ctx.arc(X(i),Y(BARS[i].h),4.5,0,7);ctx.fill();}
  ctx.restore();
}
// 기준선을 넘나든 봉(종가가 기준선 반대편으로 간 봉)마다 기준선 위에 점을 찍는다(COPY.crossDots, 13회차).
// 질문 은행 crossopen 과 같은 계산이다. 봉 간격이 0.77px 라 47번이 선으로는 안 보여서 점과 세는 숫자를 단다.
// 주가 선 위에 그린다 — 넘어간 자리가 선에 가려지지 않게.
let XO=null;
function crossIdx(){if(XO)return XO;XO=[];const o=refV();let up=BARS[0].c>=o;BARS.forEach((b,i)=>{const u=b.c>=o;if(u!==up){XO.push(i);up=u;}});return XO;}
const crossCount=(upto)=>crossIdx().filter(i=>i<=upto).length;
function crossDots(ctx,upto){
  if(!COPY.crossDots)return;
  const y=Y(refV());ctx.save();ctx.fillStyle=C.hi;ctx.lineWidth=1.5;ctx.strokeStyle='rgba(0,0,0,.7)';
  for(const i of crossIdx()){if(i>upto)break;ctx.beginPath();ctx.arc(X(i),y,5,0,7);ctx.fill();ctx.stroke();}
  ctx.restore();
}
// 주간 최저가(가장 낮은 저가) 봉에 점을 찍는다(COPY.lowDot, 14회차 — 질문 «주간 최저가는 무슨 요일»).
// 질문 은행 loday 와 같은 봉이다. 답을 미리 보이지 않게 정답 화면부터만 부른다.
function lowDot(ctx){
  if(!COPY.lowDot)return;
  const i=BARS.reduce((a,b,j)=>b.l<BARS[a].l?j:a,0);
  ctx.save();SK.low(ctx,X(i),Y(BARS[i].l));ctx.restore();
}
function openLine(ctx,a=1){
  const y=Y(refV());
  ctx.save();ctx.globalAlpha*=a;
  const pick=openLabelBox(ctx);ctx.lineCap='round';
  for(const [col,w,dash] of [['#fff',8,[]],[C.text,3.5,[16,11]]]){
    ctx.strokeStyle=col;ctx.lineWidth=w;ctx.setLineDash(dash);
    ctx.beginPath();ctx.moveTo(CX,y);ctx.lineTo(CX+CW,y);ctx.stroke();}
  ctx.setLineDash([]);
  for(const [col,r] of [['#fff',12],[C.text,7.5]]){ctx.fillStyle=col;ctx.beginPath();ctx.arc(CX,y,r,0,7);ctx.fill();}   // 시작점
  ctx.save();drop(ctx,'rgba(24,12,60,.36)',10,2,4);ctx.fillStyle=C.text;ctx.fillRect(pick.x,pick.y0,pick.w,pick.h);ctx.restore();
  txt0(ctx,pick.text,pick.x+14,pick.y0+33,OPEN_FONT,'#fff');
  ctx.restore();
}
// 이름표 자리 계산만 따로 뺐다 — 렌더 전 겹침 검사(layoutHits)가 같은 자리를 재야 해서다.
// 봉과 사건이 안 바뀌므로 한 번만 잰다. 여유가 3px 이상 남는 첫 문구를 쓴다.
let OLB=null;
function openLabelBox(ctx){
  if(OLB)return OLB;
  let best=null;
  for(const text of [refLabel(),COPY.refLabel||OPEN_LABEL,...(COPY.refLabel?[]:['시가'])]){
    const p=openLabelFit(ctx,text);
    if(p&&(!best||p.d>best.d))best={...p,text};
    if(best&&best.d>=3)break;
  }
  return OLB=best;
}
function openLabelFit(ctx,text){
  const y=Y(refV());
  ctx.save();ctx.font=OPEN_FONT;const LW=Math.ceil(ctx.measureText(text).width)+28;ctx.restore();
  const {place,side,bxs,bys}=eventSlots();
  // 선 위(선에 붙은 한 줄)와 선 아래 두 줄을 다 보고, 가장 여유가 큰 자리를 고른다.
  const bands=[[y-50,y-6],[y+6,y+50]].filter(([t,b])=>t>=CY+2&&b<=CY+CH-2);
  let pick=null;
  for(const [LY0,LY1] of bands){
    const blocked=[];
    EVENTS.forEach((ev,k)=>{
      const x=X(ev.i);
      const bx=bxs[k]!=null?bxs[k]:boxOf(ev,side[k]).bx;
      const box=vtextH(ev.tag,LH_)+PADY_*2;
      const by=place[k]?CY+14+bys[k]:CY+CH-box-14-bys[k];
      if(by<LY1&&by+box>LY0)blocked.push([bx-8,bx+BW_+8]);          // 이름표와 높이가 겹치는 라벨 상자
      const ey=Y(BARS[ev.i].c);                                     // 사건이 멈출 때의 원
      if(ey-RING_OUT<LY1+4&&ey+RING_OUT>LY0-4)blocked.push([x-RING_OUT-4,x+RING_OUT+4]);
    });
    for(let i=0;i<BARS.length;i++){                                  // 이름표 높이를 지나가는 주가 선
      const yi=Y(BARS[i].c);
      if(yi>=LY0-4&&yi<=LY1+4){const xi=X(i);blocked.push([xi-6,xi+6]);}
    }
    for(let c0=CX+6;c0<=CX+CW-LW-6;c0+=4){
      // 겹치면 음수(겹친 폭만큼), 안 겹치면 가장 가까운 것까지의 거리
      let d=1e9;
      for(const [a0,b0] of blocked){
        const gap=(c0>b0)?c0-b0:(c0+LW<a0)?a0-(c0+LW):-Math.min(b0,c0+LW)+Math.max(a0,c0);
        d=Math.min(d,gap);
      }
      if(!pick||d>pick.d)pick={d,x:c0,y0:LY0,w:LW,h:44};
    }
  }
  return pick;
}
// ── 렌더 전 겹침 검사(render.mjs 가 부른다). 사건이 멈춘 동안 그리는 원과, 그때 화면에 떠 있는
// 라벨 상자(지나간 사건 전부)·시가 이름표 사이의 틈을 px 로 낸다. 음수면 겹친 것이다.
// 눈으로 훑어서는 0.6초짜리 겹침을 놓친다 — 4회차 1번 사건이 그랬다.
function layoutHits(ctx){
  const {bxs,side,place,bys}=eventSlots();
  const lab=openLabelBox(ctx);
  const gapTo=(cx,cy,x0,y0,x1,y1)=>{const nx=Math.max(x0,Math.min(cx,x1)),ny=Math.max(y0,Math.min(cy,y1));
    return Math.hypot(cx-nx,cy-ny)-RING_OUT;};
  const out=[];
  EVENTS.forEach((ek,k)=>{
    const cx=X(ek.i),cy=Y(BARS[ek.i].c);
    EVENTS.forEach((ej,j)=>{if(ej.i>ek.i)return;
      const h=vtextH(ej.tag,LH_)+PADY_*2,bx=bxs[j]!=null?bxs[j]:boxOf(ej,side[j]).bx,by=place[j]?CY+14+bys[j]:CY+CH-h-14-bys[j];
      out.push({ring:k+1,what:`${j+1}번 상자`,gap:+gapTo(cx,cy,bx,by,bx+BW_,by+h).toFixed(1)});});
    if(lab)out.push({ring:k+1,what:'시가 이름표',gap:+gapTo(cx,cy,lab.x,lab.y0,lab.x+lab.w,lab.y0+lab.h).toFixed(1)});
  });
  return out;
}
// 라벨 상자와 주가 선 사이의 틈(px). 선은 상자 위에 그려지므로 닿으면 글자를 긋는다.
// 이웃한 두 봉을 잇는 선분이 상자의 세로 구간을 지나가는지 본다(봉 사이가 1px 도 안 돼
// 점만 보면 가파른 선이 빠져나간다). 선 두께 5 의 절반을 뺀다. 음수면 선이 상자를 지난다.
// 라벨 상자와 사건 세로선(모든 사건) 사이의 가로 틈, 번호 원끼리의 틈(px). 음수면 겹친 것이다.
function lineBoxGaps(){
  const {bxs,side,bcx}=eventSlots(), out=[];
  EVENTS.forEach((ej,j)=>{const bx=bxs[j]!=null?bxs[j]:boxOf(ej,side[j]).bx;
    EVENTS.forEach((e,k)=>{const x=X(e.i);const g=x<bx?bx-x:(x>bx+BW_?x-bx-BW_:-Math.min(x-bx,bx+BW_-x));
      out.push({what:`${j+1}번 상자↔${k+1}번 세로선`,gap:+g.toFixed(1)});});});
  for(let a=0;a<EVENTS.length;a++)for(let b=a+1;b<EVENTS.length;b++)
    out.push({what:`${a+1}번 원↔${b+1}번 원`,gap:+(Math.abs(bcx[a]-bcx[b])-34).toFixed(1)});
  // 상자끼리: 높이가 겹치는 짝만 가로 틈을 잰다
  const {place:pl,bys:BY2}=eventSlots(), Hh=k=>vtextH(EVENTS[k].tag,LH_)+PADY_*2, Yo=(k)=>pl[k]?CY+14+BY2[k]:CY+CH-Hh(k)-14-BY2[k];
  for(let a=0;a<EVENTS.length;a++)for(let b=a+1;b<EVENTS.length;b++){
    const ya=Yo(a),yb=Yo(b); if(ya+Hh(a)<=yb||yb+Hh(b)<=ya)continue;
    const A=bxs[a]!=null?bxs[a]:boxOf(EVENTS[a],side[a]).bx, B=bxs[b]!=null?bxs[b]:boxOf(EVENTS[b],side[b]).bx;
    const g=A+BW_<=B?B-(A+BW_):(B+BW_<=A?A-(B+BW_):-Math.min(A+BW_-B,B+BW_-A));
    out.push({what:`${a+1}번 상자↔${b+1}번 상자`,gap:+g.toFixed(1)});}
  return out;
}
function boxCurveGaps(){
  const {bxs,side,place,bys}=eventSlots();
  return EVENTS.map((ev,j)=>{
    const h=vtextH(ev.tag,LH_)+PADY_*2,bx=bxs[j]!=null?bxs[j]:boxOf(ev,side[j]).bx,by=place[j]?CY+14+bys[j]:CY+CH-h-14-bys[j];
    let gap=1e9;
    for(let i=1;i<BARS.length;i++){const x0=X(i-1),x1=X(i);if(x1<bx||x0>bx+BW_)continue;
      const a=Y(BARS[i-1].c),b=Y(BARS[i].c),lo=Math.min(a,b),hi=Math.max(a,b);
      const g=(hi<by)?by-hi:(lo>by+h)?lo-(by+h):-Math.min(hi-by,by+h-lo,h);
      gap=Math.min(gap,g-2.5);}
    return {box:j+1,tag:ev.tag,top:place[j],gap:+gap.toFixed(1)};
  });
}
// ── 영어 병기 밴드
// 기본 자리는 화면 아래(구분선 y1468 · 글 y1524). 이 띠는 훅·되감기·정답에서 같은 자리에 온다.
// 요약 화면만 손글씨 CTA(y1512)와 겹치므로 제목 바로 밑(y344)으로 올린다.
const BAND_MAXW=968;   // 56 ~ 1024. 구분선과 같은 폭 안에 반드시 들어와야 한다.
function enBand(ctx,line,a=1,y=1598,rule=true){
  if(!line)return;
  // 바깥 투명도를 덮어쓰면 요약이 사라진 뒤에도 이 띠만 남는다. 곱해서 같이 사라지게 한다.
  ctx.save();ctx.globalAlpha*=a;
  if(rule){ctx.strokeStyle=C.rule;ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(56,y-56);ctx.lineTo(1024,y-56);ctx.stroke();}
  // 영어 문장은 회차마다 길이가 다르다. 넘치면 글자를 줄여 안으로 넣는다.
  // 26px 까지 줄여도 안 들어가면 그 문장이 너무 긴 것이니, 화면을 망가뜨리는 대신 잘라 표시한다.
  let px=34;
  ctx.font=`500 ${px}px PD`;
  while(px>26&&ctx.measureText(line).width>BAND_MAXW){px--;ctx.font=`500 ${px}px PD`;}
  let out=line;
  if(ctx.measureText(out).width>BAND_MAXW){
    while(out.length>4&&ctx.measureText(out+'…').width>BAND_MAXW)out=out.slice(0,-1);
    out+='…';
  }
  txt(ctx,out,56,y,`500 ${px}px PD`,'#b9c2d0');
  ctx.restore();
}

// ── 훅
function drawHook(ctx,t){
  ctx.drawImage(BGC,0,0);
  txt(ctx,COPY.kicker,60,200,'700 48px PD','#d8d8d8','left','.04em');
  // 결과 숫자는 0초부터 최종값을 보인다. 예전에는 0부터 올라가는 연출이라 첫 프레임이 «결과는 +0.00%» 였다.
  // 쇼츠 피드는 첫 프레임을 쓰므로 틀린 결과가 먼저 보였다(2·3회차도 같았다. 4회차 검증에서 발견).
  const p=1;
  txt(ctx,'결과는',56,330,'700 84px PD',C.muted);
  // 색과 부호는 최종값의 방향을 따른다. 예전에는 색이 C.up 으로 박혀 있어 하락 주에도
  // 훅만 초록이었고, 카운트업 첫 프레임(-0)이 '+0.00%' 로 찍혀 표지에 걸렸다.
  const wsign=STATS.weekPct>=0?'+':'-';
  numT(ctx,wsign+Math.abs(STATS.weekPct*p).toFixed(2)+'%',44,560,'900 250px PD',
       STATS.weekPct>=0?C.up:C.down,'left','-.06em');
  const q=seg(t,hs(1.05),hs(1.50));
  if(q>0){ctx.save();ctx.globalAlpha=q;ctx.translate(0,(1-easeOut(q))*30);
    txt(ctx,COPY.q1,60,700,'700 54px PD',C.text);
    txt(ctx,COPY.q2,60,782,'900 64px PD',C.hi);
    ctx.restore();}
  const NUM='①②③④';
  const opts=QUIZ.opts.map((v,k)=>[NUM[k],v]);
  // 보기 개수는 회차마다 다르다(2회차 3개, 3회차 2개). 크기를 고정하면 개수가
  // 줄었을 때 구멍이 생긴다 — 위로 붙이면 아래에 212px, 아래로 붙이면 질문
  // 밑에 192px 가 빈다. 블록이 늘 852~1200 을 채우도록 박스 높이를 나눈다.
  // 3개일 때 높이는 104px 로 예전과 똑같다(3*104 + 2*18 = 348).
  const OY=852, OH=348, GAP=18;
  const bh=(OH-GAP*(opts.length-1))/opts.length;
  opts.forEach((o,k)=>{
    const a=seg(t,hs(1.60+k*.35),hs(2.00+k*.35));if(a<=0)return;
    ctx.save();ctx.globalAlpha=a;ctx.translate(0,(1-easeOut(a))*26);
    const y=OY+k*(bh+GAP), base=y+(bh-104)/2+70;   // 104px 일 때 예전 값과 같다
    ctx.save();SK.card(ctx,56,y,700,bh,k);ctx.restore();
    txt(ctx,o[0],96,base,'900 60px PD',SK.cardInk(k));
    numT(ctx,o[1],186,base,'900 60px PD',SK.cardInk(k));
    ctx.restore();
  });
  const h=seg(t,hs(2.75),hs(3.05));
  if(h>0){ctx.save();ctx.globalAlpha=h;
    txt(ctx,`5분봉 ${STATS.n.toLocaleString('en-US')}개, 지금부터 다시 돌려봅니다`,60,1290,'900 52px PD',C.text);
    txt(ctx,COPY.span,60,1356,'700 40px PD',C.muted);
    ctx.restore();}
  enBand(ctx,COPY.enHook,h);
  brand(ctx);
}

// ── 되감기
function drawReplay(ctx,t){
  ctx.drawImage(BGC,0,0);
  const rt=t-REPLAY[0];
  const {i,seg:sg}=progressAt(rt);
  const bar=BARS[i];
  let peak=-1e9;for(let k=0;k<=i;k++)peak=Math.max(peak,BARS[k].h);
  const dd=(bar.c/peak-1)*100;
  txt(ctx,'나스닥100 선물 · 5분봉 다시 돌려보기',60,150,'700 46px PD',C.muted);
  numT(ctx,fmt(bar.c),56,288,'900 145px PD',C.text,'left','-.04em');
  numT(ctx,bar.kst,60,368,'700 44px PD','#d8d8d8');
  txt(ctx,'고점 대비',1024,272,'700 36px PD',C.muted,'right');
  numT(ctx,dd.toFixed(2)+'%',1024,344,'900 76px PD',dd<-0.05?C.down:C.muted,'right');
  if(COPY.crossDots)numT(ctx,'시가 넘나듦 '+crossCount(i)+'번',1024,400,'800 38px PD',C.hi,'right');
  chartPanel(ctx);dayShade(ctx);
  eventLines(ctx,i,'lines');openLine(ctx);athDots(ctx,i);eventLines(ctx,i,'labels');polyline(ctx,i);crossDots(ctx,i);
  const px=X(i),py=Y(bar.c);
  ctx.save();SK.cursor(ctx,px,py,i,bar.c>=BARS[0].o);ctx.restore();
  dayAxis(ctx);
  const cur=EVENTS.find(e=>sg.hold&&e.i===sg.i1);
  const past=EVENTS.filter(e=>e.i<=i);
  const show=cur||past[past.length-1];
  if(show){
    const a=cur?easeOut(seg(rt,sg.t0,sg.t0+.3)):1;
    const dim=cur?1:.66;
    ctx.save();ctx.globalAlpha=a*dim;
    if(cur){
      ctx.save();SK.ring(ctx,px,py,cur.col);ctx.restore();
    }
    const fs=cur?42:32, ts=cur?56:42;
    ctx.save();ctx.translate(56,cur?414:428);ctx.rotate(-1.5*Math.PI/180);
    ctx.font=`900 ${fs}px PD`;
    const num=String(EVENTS.indexOf(show)+1)+'  ';
    const pw=ctx.measureText(num+show.when).width+52;
    ctx.save();SK.ribbon(ctx,pw,fs+24,show.col);ctx.restore();
    ctx.fillStyle='#fff';ctx.fillText(num+show.when,26,fs+6);ctx.restore();
    // 첫 줄 = 발표된 실제값(주인공) → 사건 색. 둘째 줄 = 예상값(비교 기준) → 회색.
    // 초안에서는 반대였다. 둘째 줄이 "지수는 하락" 같은 반응 해석이던 시절의 배색인데,
    // 그 문구를 뺀 뒤에도 색만 남아 예상값이 실제값보다 눈에 먼저 들어왔다.
    txt(ctx,show.l1,60,cur?542:536,`900 ${ts}px PD`,show.col);
    if(show.l2)txt(ctx,show.l2,60,cur?616:596,`900 ${ts}px PD`,C.muted);
    ctx.restore();
  }
  enBand(ctx,show?show.en:`Replaying ${STATS.n.toLocaleString('en-US')} five-minute bars`);
  brand(ctx);
}

// ── 정답
// 주간 저점에서 주간 시가를 되찾은 봉(종가 ≥ 시가)까지의 주가 선을 굵게 덧그린다(COPY.backPath, 16회차 — 질문 «시가 회복까지 몇 시간»).
// 질문 은행 backtostart 와 같은 두 봉이다. p 는 그려진 정도(0~1).
function backPath(ctx,p=1){
  if(!COPY.backPath||p<=0)return;
  const a=BARS.reduce((m,b,j)=>b.l<BARS[m].l?j:m,0),z=BARS.findIndex((b,j)=>j>a&&b.c>=BARS[0].o),e=a+Math.round((z-a)*p);
  ctx.save();ctx.lineJoin=ctx.lineCap='round';
  for(const [col,w] of [['#fff',19],[C.up,10]]){ctx.strokeStyle=col;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(X(a),Y(BARS[a].l));trace(ctx,a,e);ctx.stroke();}
  SK.low(ctx,X(a),Y(BARS[a].l));if(p===1)SK.low(ctx,X(z),Y(BARS[z].c));ctx.restore();
}
function drawAnswer(ctx,t){
  ctx.drawImage(BGC,0,0);
  const at=t-ANSWER[0];
  txt(ctx,'정답',60,150,'700 46px PD',C.muted);
  const p=easeOut(seg(at,.05,.5));
  ctx.save();ctx.globalAlpha=p;ctx.translate(0,(1-p)*26);
  txt(ctx,'①②③④'[QUIZ.ans],56,248,'900 58px PD',C.hi);
  txt(ctx,COPY.ansName,140,248,'900 74px PD',C.text);
  // 색을 C.down 으로 박아 두면 정답이 상승인 주에도 빨강으로 나간다.
  // 훅의 주간 등락률에서 이미 같은 버그를 고쳤다 — 여기도 부호를 따른다.
  // ansColor 를 적으면 그 색을 쓴다 — «0일» 처럼 부호가 없는 답(5회차)이 상승 색으로 나가지 않게.
  numT(ctx,COPY.ansBig,52,426,'900 180px PD',
       C[COPY.ansColor]||(String(COPY.ansBig).trim().startsWith('-')?C.down:C.up),'left','-.05em');
  ctx.restore();
  const q=seg(at,.6,.95);
  if(q>0){ctx.save();ctx.globalAlpha=q;
    numT(ctx,COPY.ansSub1,60,506,'700 50px PD',C.text);
    // 걸린 시간은 봉 간격에서 계산한다. "하루 반" 같은 어림말을 손으로 적으면
    // 회차가 바뀌어도 그대로 남고, 1회차에서 실제 29시간을 36시간으로 부풀린 적이 있다.
    txt(ctx,COPY.ansSub2,60,566,'700 42px PD',C.muted);
    ctx.restore();}
  chartPanel(ctx);dayShade(ctx);
  // 1위 사건이 일어난 자리를 세로 띠로 짚어 준다
  // 보기 번호(QUIZ.ans)로 EVENTS 를 찾으면 안 된다. 보기 개수와 사건 개수는
  // 서로 다르다. 1위 사건은 rankTop 으로만 찾는다.
  const s=seg(at,.9,1.6);
  if(COPY.answerMark==='regdays'){
    // 질문이 «정규장에서 오른 날» 이면 그날 정규장(09:30 시가 → 15:55 봉 종가) 칸을 등락 색으로 칠한다.
    // 질문 은행 updays 와 같은 계산이다. 칠만 하고 글자는 얹지 않는다 — 주가 선·라벨과 부딪힐 일이 없다.
    if(s>0)for(const d of DAYS){
      const S=BARS.filter(x=>x.d.startsWith(d)&&x.d.slice(11)>='09:30'&&x.d.slice(11)<'16:00');if(S.length<2)continue;
      const a=BARS.indexOf(S[0]),b=BARS.indexOf(S.at(-1));
      ctx.save();rr(ctx,X(a),CY,X(b)-X(a),CH,6);
      ctx.globalAlpha=s;ctx.fillStyle=PAPER;ctx.fill();   // 노란 띠 위에 바로 칠하면 파랑이 회색이 된다
      ctx.globalAlpha=s*.38;ctx.fillStyle=S.at(-1).c>S[0].o?C.up:C.down;ctx.fill();ctx.restore();
    }
  }else if(COPY.answerMark!=='none'){
    const wi=EVENTS.findIndex(e=>e.rankTop);
    if(s>0&&wi>=0){const xw=X(EVENTS[wi].i);
      ctx.save();ctx.globalAlpha=s*.40;ctx.fillStyle=C.down;
      ctx.fillRect(xw-30,CY,60,CH);ctx.restore();}
  }
  eventLines(ctx,BARS.length-1,'lines');openLine(ctx);athDots(ctx,BARS.length-1);eventLines(ctx,BARS.length-1,'labels');polyline(ctx,BARS.length-1);crossDots(ctx,BARS.length-1);lowDot(ctx);backPath(ctx,easeOut(seg(at,.9,2.1)));dayAxis(ctx);
  // 구분선(y634)이 바로 위 줄(ansSub2, y632)의 글자 아랫부분을 지나갔다 — 4회차 표본에서 발견.
  // 이 화면에서는 선을 빼고 글자만 둔다(두 줄 사이 약 28px).
  enBand(ctx,COPY.enAnswer,q,616,false);
  brand(ctx);
}

// ── 요약 + 루프
function drawSumm(ctx,t){
  ctx.drawImage(BGC,0,0);
  const st=t-SUMM[0];
  // 예전에는 요약과 루프 카드가 1초 넘게 동시에 반투명으로 겹쳐 글자 위에 글자가 얹혔다.
  // 요약은 앞 0.5초에 먼저 사라지고, 루프 카드는 그 뒤에 들어온다.
  // 요약 구간이 4.7초에서 3.0초로 줄었다(그만큼 되감기에 줬다). 안쪽 등장 시각도 같이
  // 당기지 않으면 내용이 다 뜨자마자 사라진다 — 3.0초에서 머무는 시간이 0.20초가 된다.
  const fadeOut=seg(t,SUMM[1]-1.0,SUMM[1]-0.62);  // 요약이 빠지는 구간
  const out=seg(t,SUMM[1]-0.62,SUMM[1]-0.08);     // 루프 카드가 들어오는 구간
  ctx.save();ctx.globalAlpha=1-fadeOut;
  txt(ctx,COPY.summ1,60,150,'900 52px PD',C.text);
  txt(ctx,COPY.summ2,60,214,'900 52px PD',C.hi);
  // 표의 범위를 한국어로도 밝힌다. 안 밝히면 «1위·2위·3위» 가 그 주 5분봉 전체의
  // 순위로 읽힌다 — 2.1초 앞 정답 화면이 «1,178개 중 3위» 라고 말하는 것과 어긋난다.
  txt(ctx,COPY.rowsScope||'',60,272,'700 34px PD',C.muted);
  enBand(ctx,COPY.enSumm,1,314,false);
  const rows=COPY.rows.map(r=>[r[0],r[1],keyCol(r[2])||C.text]);
  rows.forEach((r,k)=>{
    const a=easeOut(seg(st,.10+k*.14,.38+k*.14));if(a<=0)return;
    ctx.save();ctx.globalAlpha=(1-fadeOut)*a;ctx.translate(0,(1-a)*20);
    const y=342+k*100;
    txt(ctx,r[0],56,y+52,'700 46px PD',C.text);
    numT(ctx,r[1],1024,y+56,'900 56px PD',r[2],'right');
    // 마지막 줄 밑줄(y708)은 위로 올려 쌓은 사건 배지(y707~741)의 윗부분에 닿았다 — 4회차 표본.
    // 표 맨 아래 선은 없어도 읽힌다.
    if(k<rows.length-1){ctx.strokeStyle=C.rule;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(56,y+76);ctx.lineTo(1024,y+76);ctx.stroke();}
    ctx.restore();
  });
  chartPanel(ctx);dayShade(ctx);
  eventLines(ctx,BARS.length-1,'lines');openLine(ctx);athDots(ctx,BARS.length-1);eventLines(ctx,BARS.length-1,'labels');polyline(ctx,BARS.length-1);crossDots(ctx,BARS.length-1);lowDot(ctx);backPath(ctx);dayAxis(ctx);
  const c=easeOut(seg(st,0.95,1.35));
  if(c>0){ctx.save();ctx.globalAlpha=(1-fadeOut)*c;
    txt(ctx,'몇 번 고르셨나요?',60,1604,'400 88px PEN',C.hi);
    txt(ctx,'다음 주도 다시 돌려 드립니다',1024,1596,'700 44px PD','#d8d8d8','right');
    ctx.restore();}
  ctx.restore();
  if(out>0){
    if(!window.__loopC){
      const lc=document.createElement('canvas');lc.width=W;lc.height=H;const g=lc.getContext('2d');
      g.drawImage(BGC,0,0);
      txt(g,COPY.kicker,60,206,'700 48px PD','#d8d8d8','left','.04em');
      // 세로 간격: 4회차 표본에서 «결과는»(y362) 아랫부분과 «+3.17%»(250px, 윗선 약 y372)이,
      // «시가 위에 있던 시간»(y690) 과 «100%»(윗선 약 y710)이 각각 10px 안팎으로 붙어 있었다.
      // 훅 화면(«결과는» y330)과 같은 간격으로 맞추고 아래 셋을 내렸다.
      txt(g,'결과는',56,330,'700 84px PD',C.muted);
      numT(g,pct(STATS.weekPct),44,552,'900 250px PD',STATS.weekPct>=0?C.up:C.down,'left','-.06em');
      // 이 자리는 원래 "-2.17%" 같은 숫자만 들어오던 곳이라 250px 이었다. 한글이 섞이면
      // 글리프가 숫자보다 높아 위 라벨을 뚫는다. 내용을 보고 크기를 정한다.
      const lbig=/[가-힣]/.test(COPY.loopBig)?170:250;
      txt(g,COPY.loopLabel,56,700,'700 76px PD',C.muted);
      // 색을 C.down 으로 박아 두었었다(3회차 정답이 하락이라 맞아 보였다). 정답이 상승이거나
      // 비율인 회차에는 틀린 색이 나간다 — 지침 5-3. 렌더 쪽이 넘긴 색을 쓴다.
      numT(g,COPY.loopBig,44,930,`900 ${lbig}px PD`,C[COPY.loopColor]||C.down,'left','-.06em');
      txt(g,COPY.loopTail,60,1040,'700 56px PD',C.text);
      window.__loopC=lc;
    }
    ctx.save();ctx.globalAlpha=out;ctx.drawImage(window.__loopC,0,0);ctx.restore();
  }
  brand(ctx);
}

function draw(t){
  const ctx=document.getElementById('c').getContext('2d');
  ctx.clearRect(0,0,W,H);
  if(t<REPLAY[0])drawHook(ctx,t);
  else if(t<ANSWER[0])drawReplay(ctx,t);
  else if(t<SUMM[0])drawAnswer(ctx,t);
  else drawSumm(ctx,t);
  ctx.save();ctx.fillStyle=C.rule;ctx.fillRect(0,0,W,6);
  ctx.fillStyle=C.hi;ctx.fillRect(0,0,W*clamp01(t/DUR),6);ctx.restore();
}

// ── 글자: 모든 txt · numT 가 여기를 지난다. 큰 숫자(140px 이상)는 페이퍼로지(DS)로 바꾸고 옅은 그림자를 준다.
// 자리를 BX 에 적어 두면 checkFrame 이 겹침 · 그래프 칸 침범 · 가림선을 잰다.
const pxOf=f=>+f.match(/(\d+)px/)[1];
let BX=null;
function paintT(ctx,num,s,x,y,font,col,align='left',ls=''){
  const big=/900/.test(font)&&pxOf(font)>=140;
  if(big){font=font.replace('PD','DS');if(ls)ls='-.03em';}
  if(col==='#d8d8d8'||col==='#b9c2d0')col=C.sub;                       // 검정 바탕 때 쓰던 옅은 회색 두 가지
  if(BX&&ctx.globalAlpha>.45){
    ctx.save();ctx.font=font;ctx.letterSpacing=ls||'0px';const m=ctx.measureText(s);ctx.restore();
    const M=ctx.getTransform(),w=m.width,x0=(align==='right'?x-w:align==='center'?x-w/2:x)+M.e;
    BX.push({s,x0,x1:x0+w,y0:y-m.actualBoundingBoxAscent+M.f,y1:y+m.actualBoundingBoxDescent+M.f});}
  ctx.save();if(big)drop(ctx,'rgba(24,12,60,.30)',12,5,8);
  (num?numT0:txt0)(ctx,s,x,y,font,col,align,ls);ctx.restore();
}
function txt(ctx,...a){paintT(ctx,false,...a);}
function numT(ctx,...a){paintT(ctx,true,...a);}
// 한 장면을 그리며 글자 자리를 잰다. 겹침(4px 안) · 화면 밖 · 그래프 칸에 닿음 · 인스타 가림선(1622) 아래를 글로 돌려준다.
function checkFrame(t){
  BX=[];draw(t);const B=BX,bad=[];BX=null;
  const chart=t>=REPLAY[0]&&t<SUMM[1]-1,top=CY-46,bot=CY+CH+20;
  B.forEach((a,i)=>{
    if(a.x0<30||a.x1>1042)bad.push(`화면 밖 «${a.s}» ${Math.round(a.x0)}~${Math.round(a.x1)}`);
    if(a.y1>1622&&!/넘버뷰|투자 권유/.test(a.s))bad.push(`가림선 아래 «${a.s}» ${Math.round(a.y1)}`);
    if(chart&&a.y1>top-12&&a.y0<bot+4)bad.push(`그래프 칸에 닿음 «${a.s}»`);
    for(const b of B.slice(i+1))if(a.s!==b.s&&Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0)>1&&Math.min(a.y1,b.y1)-Math.max(a.y0,b.y0)>-4)bad.push(`글자 겹침 «${a.s}» «${b.s}»`);
  });
  return bad;
}

// ── 겉모습: 오려 붙인 종이
const cv=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
const drop=(ctx,col,bl,ox,oy)=>{ctx.shadowColor=col;ctx.shadowBlur=bl;ctx.shadowOffsetX=ox;ctx.shadowOffsetY=oy;};
const trace=(ctx,a,b)=>{for(let k=a;k<=b;k++)ctx.lineTo(X(k),Y(BARS[k].c));};
let seed=7;const rn=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
function grainC(w,h,lo,hi,a){const c=cv(w,h),x=c.getContext('2d'),im=x.createImageData(w,h);for(let i=0;i<im.data.length;i+=4){const v=lo+rn()*(hi-lo);im.data[i]=im.data[i+1]=im.data[i+2]=v;im.data[i+3]=a*255;}x.putImageData(im,0,0);return c;}
// 날마다 첫 봉 a · 마지막 봉 b, p = 그날 하루 등락률(%) — 전날 마지막 봉 종가(첫날은 주간 시가) → 그날 마지막 봉 종가
const dayR=()=>DAYS.map((d,k)=>{const a=BARS.findIndex(b=>b.d.startsWith(d));let b=BARS.length-1;while(!BARS[b].d.startsWith(d))b--;return{k,a,b,p:(BARS[b].c/(a?BARS[a-1].c:BARS[0].o)-1)*100};});
const PAPER='#FFF6EA',CARD=Array(4).fill('#1F46B8')/* 보기 칸은 모두 같은 색 — 한 칸만 튀면 답으로 보인다(16회차) */,SH='rgba(24,12,60,.36)';
// 날마다 칠하는 색(2026-12-25 대표 결정 — 핀비즈 방식): 오른 날 초록 · 내린 날 빨강, 그날 등락 폭이 클수록 진하다(±3% 에서 가장 진함).
const GREEN=['#C3E8C9','#56B870','#0F7A3C'],RED=['#F9C9C1','#E4645C','#A51720'];
const dayCol=p=>{const L=p>=0?GREEN:RED,x=Math.min(1,Math.abs(p)/3)*2,i=x<1?0:1,h=c=>[1,3,5].map(k=>parseInt(c.slice(k,k+2),16)),b=h(L[i+1]);return `rgb(${h(L[i]).map((v,k)=>Math.round(v+(b[k]-v)*(x-i))).join(',')})`;};
let cols=[];
const SK={
  bg(g){g.fillStyle=PAL.bg;g.fillRect(0,0,W,H);g.save();drop(g,SH,30,0,-6);g.fillStyle=PAL.fold;g.fillRect(-60,FOLD_Y,W+120,1200);g.restore();g.save();g.globalCompositeOperation='soft-light';g.drawImage(grainC(540,960,40,215,.24),0,0,W,H);g.restore();},
  panel(ctx){rr(ctx,40,CY-46,1000,CH+66,24);ctx.fillStyle=PAPER;ctx.fill();ctx.save();rr(ctx,40,CY-46,1000,CH+66,24);ctx.clip();drop(ctx,'rgba(24,12,60,.42)',30,4,14);ctx.fillStyle=PAL.bg;ctx.beginPath();ctx.rect(-100,CY-200,1300,CH+400);ctx.roundRect(40,CY-46,1000,CH+66,24);ctx.fill('evenodd');ctx.restore();},
  area(ctx,u){rr(ctx,40,CY-46,1000,CH+66,24);ctx.clip();dayR().forEach(d=>{if(u<=d.a)return;const e=Math.min(u,d.b),s=d.k?d.a-Math.round(10/(X(1)-X(0))):0,L=X(s)-(d.k?0:22),Rr=X(e)+(d.k===DAYS.length-1&&e===d.b?22:1);ctx.save();drop(ctx,SH,22,-7,-5);ctx.fillStyle=cols[d.k];ctx.beginPath();ctx.moveTo(L,CY+CH+80);ctx.lineTo(L,Y(BARS[s].c));trace(ctx,s,e);ctx.lineTo(Rr,Y(BARS[e].c));ctx.lineTo(Rr,CY+CH+80);ctx.closePath();ctx.fill();ctx.restore();});},
  line(ctx,u){ctx.lineJoin=ctx.lineCap='round';ctx.beginPath();trace(ctx,0,u);drop(ctx,SH,6,2,3);ctx.lineWidth=11;ctx.strokeStyle='#fff';ctx.stroke();ctx.shadowColor='transparent';ctx.lineWidth=4.5;ctx.strokeStyle=C.line;ctx.stroke();},
  badge(ctx,x,y,r,col,n){ctx.save();drop(ctx,SH,8,2,4);ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(x,y,r+2,0,7);ctx.fill();ctx.restore();ctx.save();ctx.font='900 23px PD';ctx.fillStyle=col;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(n,x,y+1);ctx.restore();},
  tag(ctx,x,y,w,h){ctx.save();drop(ctx,SH,12,3,5);ctx.fillStyle='#fff';ctx.fillRect(x,y,w,h);ctx.restore();},
  cursor(ctx,x,y){drop(ctx,SH,10,2,4);ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(x,y,20,0,7);ctx.fill();ctx.shadowColor='transparent';ctx.fillStyle=C.line;ctx.beginPath();ctx.arc(x,y,11,0,7);ctx.fill();},
  ring(ctx,x,y,col){drop(ctx,SH,14,3,6);ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(x,y,RING_R,0,7);ctx.fill();ctx.shadowColor='transparent';ctx.fillStyle=col;ctx.beginPath();ctx.arc(x,y,21,0,7);ctx.fill();},
  ribbon(ctx,w,h,col){drop(ctx,SH,12,3,6);ctx.fillStyle=col;ctx.fillRect(0,0,w,h);},
  card(ctx,x,y,w,h,k){ctx.translate(x+w/2,y+h/2);ctx.rotate([-.006,.005,-.004,.005][k]);drop(ctx,SH,18,4,8);ctx.fillStyle=CARD[k];ctx.fillRect(-w/2,-h/2,w,h);},
  cardInk:()=>'#fff',
  low(ctx,x,y){drop(ctx,SH,8,2,4);ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(x,y,17,0,7);ctx.fill();ctx.shadowColor='transparent';ctx.fillStyle=C.up;ctx.beginPath();ctx.arc(x,y,10,0,7);ctx.fill();}
};
function buildBg(){
  EVENTS.forEach(e=>e.col=keyCol(e.colKey));
  BGC=cv(W,H);SK.bg(BGC.getContext('2d'));
  cols=dayR().map(x=>dayCol(x.p));
}
function chartPanel(ctx){ctx.save();SK.panel(ctx);ctx.restore();}
function polyline(ctx,upto){ctx.save();SK.line(ctx,upto);ctx.restore();}
