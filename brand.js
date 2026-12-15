// 刻度是标志的构图辅助线。品牌扇区与下方体验的目标和进度相互独立。
const ticks = document.querySelector('#ticks');
for (let i = 0; i < 144; i++) {
  const tick = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  const major = i % 6 === 0;
  const quarter = i % 36 === 0;
  tick.setAttribute('d', 'M0 -287v' + (quarter ? 31 : major ? 20 : i % 3 ? 7 : 12));
  tick.setAttribute('transform', 'rotate(' + i * 2.5 + ')');
  tick.setAttribute('stroke-width', quarter ? 3 : major ? 2 : 1.2);
  tick.setAttribute('opacity', major ? .92 : .56);
  tick.style.animationDelay = i * 6 + 'ms';
  ticks.append(tick);
}

// 取自既有新手品牌动效原型的路径与时间曲线。
const initialHold=300;
const logoHours=13;
const logoRange=24-logoHours;
const strokeWidth=9;
const dotRadius=strokeWidth/2;
const gapRatio=.66;
const ringInnerRadius=50-strokeWidth;
const contentRadius=50-strokeWidth*(1+gapRatio);
const timingScale=3500/3736.438672535385;
const sectorDuration=900*timingScale;
const checkDuration=562.5*timingScale;
const dotEntranceDuration=300*timingScale;
const checkStart=initialHold+sectorDuration+dotEntranceDuration;
const forwardEnd=checkStart+checkDuration;
const retractStart=forwardEnd+250*timingScale;
const retractEnd=retractStart+320*timingScale;
const attachStart=retractEnd-120*timingScale;

const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
function strokeEase(value){const x=clamp(value);if(x===0||x===1)return x;let lo=0,hi=1;for(let i=0;i<24;i++){const t=(lo+hi)/2;const bx=3*(1-t)*(1-t)*t*.65+3*(1-t)*t*t*.35+t*t*t;if(bx<x)lo=t;else hi=t}const t=(lo+hi)/2;return 3*(1-t)*t*t+t*t*t}

function wedge(fraction,radius,startAngle){if(fraction<=0)return '';if(fraction>=.999999)return `M 50 ${50-radius} A ${radius} ${radius} 0 1 1 50 ${50+radius} A ${radius} ${radius} 0 1 1 50 ${50-radius} Z`;const end=startAngle+fraction*Math.PI*2;return `M 50 50 L ${50+radius*Math.cos(startAngle)} ${50+radius*Math.sin(startAngle)} A ${radius} ${radius} 0 ${fraction>.5?1:0} 1 ${50+radius*Math.cos(end)} ${50+radius*Math.sin(end)} Z`}
function feedingSector(h){const fasting=clamp(h/24);return wedge(1-fasting,contentRadius,-Math.PI/2+fasting*Math.PI*2)}
const checkStartPoint={x:31,y:53};
const checkEndPoint={x:68,y:33};
const checkCorner={x:44,y:69};
const firstLength=Math.hypot(checkCorner.x-checkStartPoint.x,checkCorner.y-checkStartPoint.y);
const lastLength=Math.hypot(checkEndPoint.x-checkCorner.x,checkEndPoint.y-checkCorner.y);
const checkLength=firstLength+lastLength;
const motionVector={x:(checkEndPoint.x-checkCorner.x)/lastLength,y:(checkEndPoint.y-checkCorner.y)/lastLength};
const ringVector={x:checkEndPoint.x-50,y:checkEndPoint.y-50};
const ringProjection=ringVector.x*motionVector.x+ringVector.y*motionVector.y;
const contactRadius=ringInnerRadius-dotRadius;
const sinkRadius=contactRadius+strokeWidth*.3;
const ringDistance=ringVector.x*ringVector.x+ringVector.y*ringVector.y-contactRadius*contactRadius;
const attachDistance=-ringProjection+Math.sqrt(ringProjection*ringProjection-ringDistance);
const attachTarget={x:checkEndPoint.x+motionVector.x*attachDistance,y:checkEndPoint.y+motionVector.y*attachDistance};
const attachAngle=Math.atan2(attachTarget.y-50,attachTarget.x-50);
// 圆点外缘刚接触内侧后，再沿勾末段直线陷入自身直径的 30%。
const sinkDistance=-ringProjection+Math.sqrt(ringProjection*ringProjection-(ringVector.x*ringVector.x+ringVector.y*ringVector.y-sinkRadius*sinkRadius));
// 以胶囊中点为运动基准，继承交接前速度；近端追上远端时整体不停顿、不突增。
const handoffLength=checkLength*Math.pow((retractEnd-attachStart)/(retractEnd-retractStart),3);
const retractSpeed=3*checkLength*Math.pow((retractEnd-attachStart)/(retractEnd-retractStart),2)/(retractEnd-retractStart);
const attachSpeed=retractSpeed/2;
const catchDuration=2*handoffLength/retractSpeed;
const attachSpeedup=1.8;
const attachDuration=(attachDistance+handoffLength/2)/attachSpeed/attachSpeedup;
const attachEnd=attachStart+attachDuration;
const sinkDuration=2*(sinkDistance-attachDistance)/attachSpeed;
const sinkTime=attachEnd+sinkDuration;
const orbitRadius=contentRadius-dotRadius;
const sinkTarget={x:checkEndPoint.x+motionVector.x*sinkDistance,y:checkEndPoint.y+motionVector.y*sinkDistance};
const orbitStartPoint={x:50+orbitRadius*Math.cos(attachAngle),y:50+orbitRadius*Math.sin(attachAngle)};
const orbitStart=sinkTime+180*timingScale;
const orbitEnd=orbitStart+620*timingScale;
const fillEnd=orbitEnd+400*timingScale;
const total=fillEnd+100;
function checkPoint(distance){
  if(distance<=firstLength){const t=distance/firstLength;return {x:31+13*t,y:53+16*t}}
  const t=(distance-firstLength)/lastLength;return {x:44+24*t,y:69-36*t};
}
function checkSlice(from,to,dx=0,dy=0){
  const a=checkPoint(from),b=checkPoint(to);
  return `M ${a.x+dx} ${a.y+dy}${from<firstLength&&to>firstLength?` L ${44+dx} ${69+dy}`:''} L ${b.x+dx} ${b.y+dy}`;
}
function motionState(ms){
  const time=Math.max(0,Math.min(total,ms));
  const hours=logoHours+logoRange*ease((time-initialHold)/sectorDuration);
  const entranceStart=initialHold+sectorDuration;
  const dotProgress=clamp((time-entranceStart)/dotEntranceDuration);
  const dotScale=dotProgress<.65?1.2*ease(dotProgress/.65):1.2-.2*ease((dotProgress-.65)/.35);
  let path=checkSlice(0,0),width=strokeWidth;
  if(time<checkStart){
    width=strokeWidth*dotScale;
  }else if(time<forwardEnd){
    const end=checkLength*strokeEase((time-checkStart)/checkDuration);
    path=checkSlice(0,end);
  }else if(time<orbitStart){
    // 同一条勾从起点收向末端；只剩短胶囊时开始吸附，近端继续追上远端。
    const p=clamp((time-retractStart)/(retractEnd-retractStart));
    let remaining=checkLength*Math.pow(1-p,3);
    let travel=0;
    if(time>=attachStart){
      remaining=handoffLength*Math.pow(1-clamp((time-attachStart)/catchDuration),2);
    }
    const from=checkLength-remaining;
    if(time>=attachStart&&time<attachEnd){
      const p=(time-attachStart)/attachDuration;
      // 缩短位移时间，起止速度仍与收勾及原陷入动画连续。
      const progress=p/attachSpeedup+(1-1/attachSpeedup)*ease(p);
      travel=(attachDistance+handoffLength/2)*progress-(handoffLength-remaining)/2;
    }else if(time>=attachEnd&&time<sinkTime){
      const p=(time-attachEnd)/sinkDuration;
      travel=attachDistance+(sinkDistance-attachDistance)*(2*p-p*p);
    }else if(time>=sinkTime){
      const p=ease((time-sinkTime)/(orbitStart-sinkTime));
      const point={x:sinkTarget.x+(orbitStartPoint.x-sinkTarget.x)*p,y:sinkTarget.y+(orbitStartPoint.y-sinkTarget.y)*p};
      path=`M ${point.x} ${point.y} L ${point.x} ${point.y}`;
    }
    if(time<sinkTime){const dx=motionVector.x*travel,dy=motionVector.y*travel;path=checkSlice(from,checkLength,dx,dy)}
  }else{
    const angle=attachAngle-(Math.PI+attachAngle)*ease((time-orbitStart)/(orbitEnd-orbitStart));
    const far={x:50+orbitRadius*Math.cos(angle),y:50+orbitRadius*Math.sin(angle)};
    path=`M ${far.x} ${far.y} L ${far.x} ${far.y}`;
  }
  return {time,hours,path,width,visible:time>=entranceStart&&time<orbitEnd};
}

const emblem = document.querySelector('#emblem');
const instrument = emblem.closest('.instrument');
const glint = emblem.querySelector('#glint');
const motion = document.querySelector('#motion');
const sector = emblem.querySelector('#sector');
const stroke = emblem.querySelector('#check');
const fill = emblem.querySelector('#fill');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let frame = 0;

// 光点只沿刻度移动，保持品牌图形和各层圆心对齐。
emblem.onpointermove = event => {
  if (reduced.matches || event.pointerType !== 'mouse') return;
  const box = emblem.getBoundingClientRect();
  const x = event.clientX - box.left - box.width / 2;
  const y = event.clientY - box.top - box.height / 2;
  const distance = Math.hypot(x, y);
  glint.classList.toggle('lit', distance > box.width * .14);
  if (distance) glint.setAttribute('transform', 'translate(' + 276*x/distance + ' ' + 276*y/distance + ')');
};
emblem.onpointerleave = () => glint.classList.remove('lit');
motion.onclick = () => {
  const paused = instrument.classList.toggle('paused');
  motion.title = paused ? '继续走秒' : '暂停秒针';
  motion.setAttribute('aria-label', motion.title);
};
new IntersectionObserver(([entry]) => {
  instrument.classList.toggle('away', !entry.isIntersecting);
}).observe(instrument);

function render(time) {
  const state = motionState(time);
  sector.setAttribute('d', feedingSector(time >= fillEnd ? logoHours : state.hours));
  stroke.setAttribute('d', state.path);
  stroke.setAttribute('stroke-width', state.width);
  stroke.setAttribute('opacity', state.visible ? 1 : 0);
  fill.setAttribute('r', time >= orbitEnd && time < fillEnd
    ? dotRadius + (54 - dotRadius) * ease((time - orbitEnd) / (fillEnd - orbitEnd)) : 0);
}

emblem.onclick = () => {
  if (frame || reduced.matches) return;
  const start = performance.now();
  function draw(now) {
    render(now - start);
    frame = now - start < total ? requestAnimationFrame(draw) : 0;
  }
  frame = requestAnimationFrame(draw);
};

function applyMotionPreference() {
  motion.hidden = reduced.matches;
  emblem.disabled = reduced.matches;
  emblem.title = reduced.matches ? '' : '播放品牌动效';
  emblem.setAttribute('aria-label', reduced.matches ? '断时标志' : '播放断时品牌动效');
  if (reduced.matches) {
    glint.classList.remove('lit');
    cancelAnimationFrame(frame);
    frame = 0;
    render(total);
  }
}
applyMotionPreference();
reduced.addEventListener('change', applyMotionPreference);
