const messages = {
 en: {
  win:'You win!', loss:'You lose', draw:'Draw', white:'White wins!', black:'Black wins!',
  throne:'The throne was held safely through the opponent’s reply.',
  mate:'Checkmate: the losing side has no way to escape.',
  stalemate:'Stalemate: there is no legal move and no check.',
  agreement:'Both sides agreed to a draw.',
  repetition:'The same position occurred three times.',
  noCapture:'One hundred turns passed without a capture.',
  resign:'The losing side resigned.', timeout:'The losing side ran out of time.'
 },
 be: {
  win:'Вы перамаглі!', loss:'Вы прайгралі', draw:'Нічыя', white:'Белыя перамаглі!', black:'Чорныя перамаглі!',
  throne:'Пасля ходу суперніка тая самая фігура ўтрымала трон.',
  mate:'Мат: ніводны ход не ратуе ад паражэння.',
  stalemate:'Пат: няма ні дазволенага ходу, ні шаху.',
  agreement:'Абодва бакі пагадзіліся на нічыю.',
  repetition:'Тая самая пазіцыя паўтарылася тройчы.',
  noCapture:'Сто хадоў прайшло без узяцця.',
  resign:'Партыя скончылася здачай.', timeout:'У аднаго з гульцоў скончыўся час.'
 }
};
const color = side => side==='w'?'white':'black';
function artwork({mode,humanSide,result:{winner,reason}}, kind) {
 if(!winner)return 'shared/draw';
 if(reason==='throne')return `shared/throne-${color(winner)}`;
 if(mode==='local')return `local/victory-${color(winner)}`;
 return `cpu/${kind==='win'?'victory':'defeat'}-${color(humanSide)}`;
}
export function outcome(match, lang) {
 const {winner, reason}=match.result, words=messages[lang];
 const kind=!winner?'draw':match.mode==='cpu'?(winner===match.humanSide?'win':'loss'):'win';
 const title=!winner?words.draw:match.mode==='cpu'?words[kind]:words[winner==='w'?'white':'black'];
 return {kind,title,description:words[reason],art:`./results/${artwork(match,kind)}.svg`};
}
