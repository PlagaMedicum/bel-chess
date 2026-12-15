import { legalActions, status, isPalace, THRONE } from './rules.mjs';
import { newMatch, dispatch, clockRunning, timeLeft, score } from './match.mjs';
import { text } from './i18n.mjs';
import { outcome } from './outcome.mjs';

const $ = id => document.getElementById(id);
const defaultLang = navigator.language.toLowerCase().startsWith('be') ? 'be' : 'en';
let prefs = { lang: defaultLang, hints: true, theme: 'system', flipped:false, showClock:true };
try { const stored=JSON.parse(localStorage.getItem('bel-chess:prefs:v1')); if (stored && ['be','en'].includes(stored.lang) && typeof stored.hints === 'boolean' && ['system','light','dark'].includes(stored.theme)) prefs={lang:stored.lang,hints:stored.hints,theme:stored.theme,flipped:stored.flipped===true,showClock:stored.showClock!==false}; } catch {}
const save = () => { try { localStorage.setItem('bel-chess:prefs:v1',JSON.stringify(prefs)); } catch {} };
const t = key => text[prefs.lang][key];
const sideName = side => t(side === 'w' ? 'white' : 'black');
const coord = index => String.fromCharCode(97+index%9)+(Math.floor(index/9)+1);
const pieceCode = kind => prefs.lang === 'be' ? ({A:'А',K:'К',G:'Г',L:'Л',M:'М',V:'В',r:'р'})[kind] : kind;
let match = null;
try {
 const saved=JSON.parse(localStorage.getItem('bel-chess:game:v1'));
 if(saved && ['local','cpu'].includes(saved.mode) && ['w','b'].includes(saved.humanSide) && Number.isInteger(saved.minutes) && saved.minutes>=0 && saved.minutes<=780 &&
   Array.isArray(saved.position?.board) && saved.position.board.length===81 && saved.position.board.every(p=>p===null || (['w','b'].includes(p.side) && 'AKGLMVr'.includes(p.kind))) &&
   ['w','b'].includes(saved.position.turn) && saved.position.castling && Number.isInteger(saved.position.pliesWithoutCapture) &&
   Array.isArray(saved.history) && saved.history.every(h=>h && (h.type==='result' || (h.type==='action' && h.piece && h.action && Array.isArray(h.events)))) &&
   saved.occurrences && saved.remaining && Number.isFinite(saved.remaining.w) && Number.isFinite(saved.remaining.b) &&
   (saved.turnStarted===null || Number.isFinite(saved.turnStarted))) match=saved;
} catch {}
if(match){
 if(!match.history.length)match.turnStarted=null; // Older saves started the clock before the opening move.
 if(!Array.isArray(match.past))match.past=[];
 if(!Array.isArray(match.future))match.future=[];
}
const recent=match?.history.findLast(h=>h.type==='action');
let flipped=prefs.flipped, selected=null, focus=0, actions=[], worker=null, request=0, working=false, workerFailed=false,
 last=recent?(recent.action.from===undefined?[recent.action.at]:[recent.action.from,recent.action.to]):null,
 notice=recent?.events.includes('throne')?'throneCall':'', timer=null, renderedLang=null;
const squares=[];
const history=$('history'), renderedHistory=[];
const board=$('board');
const game=board.closest('main');
const newDialog=$('new-dialog');
const setup=$('new-form').elements;
const clocks=[['w',$('white-clock')],['b',$('black-clock')]];
const resultDialog=$('result-dialog');
let presentedResult=null;
const frame=$('board-frame');
for(const [axis,labels] of [['ranks','987654321'],['files','abcdefghi']]){
 const gutter=frame.querySelector(`.${axis}`);
 for(const label of labels){const mark=document.createElement('span');mark.textContent=label;gutter.append(mark);}
}
for(let i=0;i<81;i++) {
  const button=document.createElement('button'); button.type='button'; button.className='square'; button.setAttribute('role','gridcell'); button.dataset.square=i;
  button.addEventListener('click',()=>activate(i)); button.addEventListener('focus',()=>{focus=i; updateTabStops();});
  button.addEventListener('keydown',event=>{
    const key=event.key; if(key==='Escape'){selected=null;notice='';render();event.preventDefault();return;}
    const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[key];
    if(!delta)return;
    const col=flipped?8-i%9:i%9, row=flipped?Math.floor(i/9):8-Math.floor(i/9), x=col+delta[0], y=row+delta[1];
    if(x>=0&&x<9&&y>=0&&y<9){const file=flipped?8-x:x, rank=flipped?y:8-y;focus=rank*9+file;squares[focus].focus();}
    event.preventDefault();
  });
  squares.push(button); board.append(button);
}
const border=document.createElement('div'); border.className='palace-border'; border.setAttribute('aria-hidden','true'); board.append(border);
function stopWorker(){request++;working=false;if(worker){worker.terminate();worker=null;}}
function saveGame(){try{localStorage.setItem('bel-chess:game:v1',JSON.stringify(match));}catch{}}
function send(command,now){const previous=match.result,accepted=dispatch(match,command,now);if((accepted && command.type!=='tick') || (!previous && match.result))saveGame();return accepted;}
function updateTabStops(){for(let i=0;i<81;i++)squares[i].tabIndex=i===focus?0:-1;}
function translate(){
 document.documentElement.lang=prefs.lang;
 document.documentElement.dataset.theme=prefs.theme;
 $('theme').value=prefs.theme;$('hints').checked=prefs.hints;
 $('show-clock').checked=prefs.showClock;
 if(renderedLang===prefs.lang)return;
 renderedLang=prefs.lang;
 history.replaceChildren();
 renderedHistory.length=0;
 document.querySelectorAll('[data-i18n]').forEach(node=>node.textContent=t(node.dataset.i18n));
 const subtitle = $('game-subtitle');
 subtitle.lang = prefs.lang === 'be' ? 'en' : 'be';
 subtitle.textContent = text[subtitle.lang].title;
 document.title = `${t('title')} — ${subtitle.textContent}`;
 board.setAttribute('aria-label',t('board'));
 const content=$('rule-text');content.replaceChildren();
 for(const [heading,...blocks] of t('sections')){
   const h=document.createElement('h3');h.textContent=heading;content.append(h);
   for(const block of blocks){
     if(typeof block==='string'){
       const p=document.createElement('p');p.textContent=block;content.append(p);
     }else{
       const guide=document.createElement('dl');guide.className='rule-pieces';
       for(const kind of block){
         const name=document.createElement('dt'),move=document.createElement('dd');
         name.append(icon(kind),document.createTextNode(`${t('piece')[kind]} (${pieceCode(kind)})`));
         move.textContent=t('moves')[kind];guide.append(name,move);
       }
       content.append(guide);
     }
   }
 }
}
function icon(kind){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),use=document.createElementNS('http://www.w3.org/2000/svg','use');svg.setAttribute('viewBox','0 0 64 64');svg.setAttribute('aria-hidden','true');use.setAttribute('href',`./pieces.svg#${kind}`);svg.append(use);return svg;}
function notation(item){
 if(item.type==='result')return resultText(item.result);
 const {action:a,piece,events,result}=item; let out='';
 if(a.type==='crown')out=pieceCode('K')+coord(a.at)+'^';
 else if(a.type==='promote')out=coord(a.at)+'('+pieceCode(a.kind)+')';
 else if(a.type==='castle')out=(a.to>a.from?'O-O':'O-O-O')+' '+coord(a.from)+'–'+coord(a.to);
 else out=pieceCode(piece.kind)+coord(a.from)+(item.capture?'×':'-')+coord(a.to)+(a.promotion?'('+pieceCode(a.promotion)+')':'');
 if(result?.reason==='mate')out+='#'; else if(events.includes('check'))out+='+';
 if(events.includes('throne'))out+='*';if(events.includes('rokash'))out+='~';if(result&&!result.winner)out+='=';
 return out;
}
function resultText(result){
 if(!result)return '';
 const names={throne:'throneWin',mate:'mate',stalemate:'stalemate',agreement:'agreement',repetition:'repetition',noCapture:'noCapture',resign:'resigned',timeout:'timeout'};
 const points=score(result).map(x=>x===0.5?'½':x).join('–');
 let verdict=t('draw');
 if(result.winner){
   const side=sideName(result.winner);
   verdict=prefs.lang==='be'?`${t('wins')[0].toUpperCase()+t('wins').slice(1)} ${side.toLowerCase()}`:`${side} ${t('wins')}`;
 }
 return `${t(names[result.reason])} · ${verdict} · ${points}`;
}
function renderHistory(){
 const entries=match.history;
 while(renderedHistory.length && renderedHistory.at(-1)!==entries[renderedHistory.length-1]){
   renderedHistory.pop();
   history.lastElementChild.remove();
 }
 for(let i=renderedHistory.length;i<entries.length;i++){
   const item=entries[i], li=document.createElement('li');
   li.textContent=notation(item);
   history.append(li);
   renderedHistory.push(item);
 }
}
function render(){
 translate();
 game.hidden=!match;
 if(!match)return;
 if(!match.result){presentedResult=null;if(resultDialog.open)resultDialog.close();}
 else {
   const presentation=outcome(match,prefs.lang);
   $('result-title').textContent=presentation.title;
   $('result-description').textContent=presentation.description;
   $('result-score').textContent=score(match.result).map(x=>x===0.5?'½':x).join('–');
   const art=$('result-art');
   if(art.getAttribute('src')!==presentation.art)art.src=presentation.art;
   if(presentedResult!==match.result){presentedResult=match.result;resultDialog.showModal();}
 }
 actions=match.result?[]:legalActions(match.position);
 const state=status(match.position), threatened=state.check?match.position.board.findIndex(p=>p?.side===match.position.turn&&p.kind==='A'):state.rokash?THRONE:-1;
 $('turn').textContent=match.result?resultText(match.result):`${t('turn')}: ${sideName(match.position.turn)}`;
 const flags=[];if(state.check)flags.push(t('check'));if(state.rokash)flags.push(t('rokash'));if(state.crownRequired)flags.push(t('coronation'));
 $('status').textContent=match.result?resultText(match.result):[notice?t(notice):'',...flags,working?t('thinking'):'',workerFailed?t('workerError'):''].filter(Boolean).join(' · ');
 $('retry').hidden=!workerFailed || !!match.result;$('offer').disabled=!canPlay();$('resign').disabled=!canPlay();
 $('undo').hidden=!(match.history.at(-1)?.type==='action' && match.past.length && (match.mode==='local'||match.past.some(step=>step.entry.side===match.humanSide)));
 $('redo').hidden=!match.future.length || !!match.result;
 $('draw-response').hidden=!match.offer || !!match.result;
 const targets=selected===null?[]:actions.filter(a=>a.from===selected && (a.type==='move'||a.type==='castle'));
 frame.classList.toggle('flipped',flipped);
 for(let i=0;i<81;i++){
   const b=squares[i],p=match.position.board[i],col=flipped?8-i%9:i%9,row=flipped?Math.floor(i/9):8-Math.floor(i/9);
   const palace=isPalace(i), moveMark=i===last?.at(-1)?' last-to':last?.length===2&&i===last[0]?' last-from':'';
   b.style.gridColumn=col+1;b.style.gridRow=row+1;b.className=`square ${(i%9+Math.floor(i/9))%2?'light':'dark'}${p?' '+(p.side==='w'?'white':'black'):''}${palace?' palace':''}${i===THRONE?' throne':''}${i===selected?' selected':''}${moveMark}${i===threatened?' danger':''}`;
   b.replaceChildren();if(p)b.append(icon(p.kind));
   if(prefs.hints && targets.some(a=>a.to===i)){const mark=document.createElement('span');mark.className='hint'+(p?' capture':'');b.append(mark);}
   const label=[coord(i),p?text[prefs.lang].describePiece(p):t('empty'),palace?t('palace'):'',i===THRONE?t('throne'):'',i===selected?t('selected'):'',prefs.hints&&targets.some(a=>a.to===i)?t(p?'capture':'legal'):''].filter(Boolean).join(', ');
   b.setAttribute('aria-label',label);b.setAttribute('aria-selected',i===selected?'true':'false');
 }
 updateTabStops();
 renderHistory();
 const special=$('special');special.replaceChildren();
 if(!match.result && canPlay()){
   for(const action of actions.filter(a=>a.type==='crown'||a.type==='promote')){const b=document.createElement('button');b.textContent=action.type==='crown'?`${t('coronation')} ${coord(action.at)}`:`${t('promote')} ${coord(action.at)} → ${t('piece')[action.kind]}`;b.addEventListener('click',()=>commit(action));special.append(b);}
 }
 renderClocks();
 if(match.result)stopWorker();else startComputer();
 syncTimer();
}
function renderClocks(){
 $('clocks').hidden=!prefs.showClock||!match.minutes;
 $('untimed-game').hidden=!prefs.showClock||!!match.minutes;
 if($('clocks').hidden)return;
 const running=clockRunning(match);
 for(const [side,clock] of clocks)clock.classList.toggle('running',running&&side===match.position.turn);
 updateClock();
}
function updateClock(now=Date.now()){
 if(!prefs.showClock||!match.minutes)return;
 for(const [side,clock] of clocks){
   const seconds=Math.ceil(timeLeft(match,side,now)/1000);
   const time=clock.lastElementChild, label=`${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;
   if(time.textContent!==label)time.textContent=label;
   clock.classList.toggle('low',seconds<=10);
 }
}
function canPlay(){return !match.result && (match.mode==='local'||match.position.turn===match.humanSide) && !working;}
function activate(i){
 focus=i;updateTabStops();if(!canPlay())return;
 const p=match.position.board[i],own=p?.side===match.position.turn;
 if(selected!==null){
   const possible=actions.filter(a=>a.from===selected&&a.to===i&&(a.type==='move'||a.type==='castle'));
   if(possible.length){if(possible.length===1)commit(possible[0]);else chooseMove(possible);return;}
 }
 if(own){selected=i;notice='';}else if(selected!==null){notice='invalid';}
 render();
}
function chooseMove(possible){
 const dialog=$('choice-dialog'), container=$('choices');$('choice-title').textContent=t('promote');container.replaceChildren();
 for(const action of possible){const button=document.createElement('button');button.type='button';button.textContent=action.promotion?t('piece')[action.promotion]:action.type==='castle'?(action.to>action.from?'O-O':'O-O-O'):t('none');button.addEventListener('click',()=>{dialog.close();commit(action);});container.append(button);}
 dialog.showModal();
}
function commit(action, fromComputer=false){
 const side=match.position.turn;
 const accepted=send({type:'action',side,action},Date.now());
 if(accepted){const entry=match.history.at(-1);last=action.from===undefined?[action.at]:[action.from,action.to];selected=null;notice=entry.events.includes('throne')?'throneCall':'';workerFailed=false;}
 else if(fromComputer && !match.result){workerFailed=true;stopWorker();}
 render();
}
function startComputer(){
 if(match.mode!=='cpu'||match.position.turn===match.humanSide||match.result||working||workerFailed)return;
 try {
   if(!worker)worker=new Worker(new URL('./ai-worker.mjs',import.meta.url),{type:'module'});
   const id=++request;working=true;
   worker.onmessage=event=>{
     if(event.data.id!==request)return;
     working=false;
     commit(event.data.action,true);
   };
   worker.onerror=()=>{if(id!==request)return;working=false;send({type:'tick'},Date.now());workerFailed=!match.result;stopWorker();render();};
   worker.postMessage({id,position:match.position,occurrences:match.occurrences,difficulty:match.difficulty,
     remainingMs:timeLeft(match,match.position.turn,Date.now()),opening:match.history.length<2,previousOpening:match.previousOpening});
   $('status').textContent=t('thinking');
 } catch {working=false;workerFailed=true;stopWorker();$('status').textContent=t('workerError');$('retry').hidden=false;}
}
function updateSetup(){
 $('side-choice').hidden=setup.mode.value!=='cpu';
 $('difficulty-choice').hidden=$('side-choice').hidden;
 const custom=setup.timeControl.value==='custom';
 $('custom-clock').hidden=!custom;
 setup.minutes.disabled=!custom;
}
function closeDialogs(){
 for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();
}
function startGame(options){
 stopWorker();
 const previous=match;
 match=newMatch(options);
 if(match.mode==='cpu' && previous?.mode==='cpu' && match.humanSide===previous.humanSide){
   const opener=previous.history[match.humanSide==='w'?1:0];
   match.previousOpening=opener?.action??previous.previousOpening;
 }
 saveGame();
 focus=0;selected=null;last=null;notice='';workerFailed=false;
 $('game-history').open=false;
 closeDialogs();
 render();
 squares[focus].focus();
}
$('new').addEventListener('click',()=>{
 if(match){
   setup.mode.value=match.mode;
   setup.humanSide.value=match.humanSide;
   setup.difficulty.value=match.difficulty??'normal';
   if(!setup.difficulty.value)setup.difficulty.value='normal';
   setup.timeControl.value=String(match.minutes);
   if(!setup.timeControl.value){setup.timeControl.value='custom';setup.minutes.value=match.minutes;}
 }
 updateSetup();
 newDialog.showModal();
});
newDialog.addEventListener('close',()=>{if(!match)$('new').focus();});
setup.mode.addEventListener('change',updateSetup);
setup.timeControl.addEventListener('change',updateSetup);
$('new-form').addEventListener('submit',event=>{
 if(event.submitter?.value!=='start')return;
 event.preventDefault();
 const minutes=Number(setup.minutes.disabled?setup.timeControl.value:setup.minutes.value);
 if(match&&!match.result&&match.history.some(x=>x.type==='action')&&!confirm(t('confirmReplace')))return;
 startGame({mode:setup.mode.value,humanSide:setup.humanSide.value,minutes,difficulty:setup.difficulty.value});
});
$('review-game').addEventListener('click',()=>{
 closeDialogs();
 $('game-history').open=true;
 squares[last?.at(-1)??focus].focus();
});
$('play-again').addEventListener('click',()=>startGame(match));
$('rules').addEventListener('click',()=>$('rules-dialog').showModal());
$('settings').addEventListener('click',()=>$('settings-dialog').showModal());
$('flip').addEventListener('click',()=>{flipped=!flipped;prefs.flipped=flipped;save();render();});
for(const button of document.querySelectorAll('.language-switch')){
 button.addEventListener('click',()=>$('language-dialog').showModal());
}
$('language-form').addEventListener('submit',event=>{
 const lang=event.submitter?.value;
 if(lang){prefs.lang=lang;save();render();}
});
$('theme').addEventListener('change',event=>{prefs.theme=event.target.value;save();render();});
$('hints').addEventListener('change',event=>{prefs.hints=event.target.checked;save();render();});
$('show-clock').addEventListener('change',event=>{prefs.showClock=event.target.checked;save();if(match)renderClocks();});
$('offer').addEventListener('click',()=>{send({type:'offerDraw',side:match.position.turn},Date.now());render();});
$('accept').addEventListener('click',()=>{send({type:'acceptDraw',side:match.offer==='w'?'b':'w'},Date.now());render();});
$('decline').addEventListener('click',()=>{send({type:'declineDraw',side:match.offer==='w'?'b':'w'},Date.now());render();});
$('resign').addEventListener('click',()=>{if(confirm(t('confirmResign'))){send({type:'resign',side:match.position.turn},Date.now());render();}});
$('retry').addEventListener('click',()=>{workerFailed=false;render();});
function refreshTrail(){
 const entry=match.history.findLast(item=>item.type==='action');
 last=entry?(entry.action.from===undefined?[entry.action.at]:[entry.action.from,entry.action.to]):null;
 notice=entry?.events.includes('throne')?'throneCall':'';selected=null;workerFailed=false;
}
$('undo').addEventListener('click',()=>{
 stopWorker();
 const now=Date.now();
 if(match.mode==='cpu'){
   while(match.past.length){const side=match.past.at(-1).entry.side;if(!send({type:'undo'},now)||side===match.humanSide)break;}
 }else send({type:'undo'},now);
 refreshTrail();render();
});
$('redo').addEventListener('click',()=>{
 stopWorker();
 const now=Date.now();
 if(send({type:'redo'},now) && match.mode==='cpu' && match.future.at(-1)?.entry.side!==match.humanSide && match.future.length)send({type:'redo'},now);
 refreshTrail();render();
});
document.addEventListener('visibilitychange',()=>{if(match&&!document.hidden){send({type:'tick'},Date.now());render();}});
function syncTimer(){
 const running=clockRunning(match);
 if(running&&!timer)timer=setInterval(()=>{const now=Date.now();send({type:'tick'},now);if(match.result)render();else updateClock(now);},250);
 if(!running&&timer){clearInterval(timer);timer=null;}
}
if(match)send({type:'tick'},Date.now());
render();
if(!match)newDialog.showModal();
if('serviceWorker' in navigator){
 const serviceWorker=navigator.serviceWorker;
 let controlled=!!serviceWorker.controller;
 serviceWorker.addEventListener('controllerchange',()=>{
   if(controlled && serviceWorker.controller)location.reload();
   controlled=!!serviceWorker.controller;
 });
 serviceWorker.register('./sw.js').then(registration=>{
   const button=$('reload-update');
   const showUpdate=()=>{button.hidden=!serviceWorker.controller||!registration.waiting;};
   const watchInstall=()=>registration.installing?.addEventListener('statechange',showUpdate);
   registration.addEventListener('updatefound',watchInstall);
   watchInstall();
   showUpdate();
   button.addEventListener('click',()=>registration.waiting?.postMessage('activate-update'));
   document.addEventListener('visibilitychange',()=>{
     if(!document.hidden)registration.update().catch(()=>{});
   });
 }).catch(()=>{});
}
