'use strict';
function lineEntries(){
 return window.LINE_GLOSS?.[state.lesson]?.[progress().line]||[];
}
function linkedSentence(jp){
 const tokens=lineEntries();
 let offset=0;
 const result=[];
 tokens.forEach(([word],i)=>{
  const at=jp.indexOf(word,offset);
  if(at<0)return;
  result.push(E(jp.slice(offset,at)),'<button class="inline-word" data-action="gloss-word" data-value="'+i+'" title="查看词义">'+E(word)+'</button>');
  offset=at+word.length;
 });
 result.push(E(jp.slice(offset)));
 return result.join('');
}
function showLineWords(index=null){
 const list=lineEntries(),line=currentTurn();
 const one=Number.isInteger(index)&&list[index],items=one?[[list[index],index]]:list.map((r,i)=>[r,i]);
 const rows=items.map(([[jp,kana,zh],i])=>{
  const kept=window.hasVocabEntry?.(list[i]);
  return '<section class="gloss-item"><div><strong lang="ja">'+E(jp)+'</strong><small lang="ja">'+E(kana)+'</small></div><p>'+E(zh)+'</p><div class="gloss-tools">'+btn('gloss-audio','听发音','audio-btn','volume','data-value="'+i+'"')+btn('gloss-store',kept?'已加入生词本':'加入生词本','btn compact','bookmark','data-value="'+i+'" '+(kept?'disabled':''))+'</div></section>';
 }).join('');
 openModal('对白词解','<div class="kicker">第 '+pad(state.lesson)+' 课 · '+E(lesson().place)+'</div><h2>'+E(one?list[index][0]:'这句话怎么理解？')+'</h2><div class="gloss-source"><b lang="ja">'+E(line[1])+'</b><p>'+E(line[3])+'</p>'+btn('gloss-full','整句示范','text-button','volume')+'</div>'+rows+'<div class="gloss-bottom">'+(one?btn('gloss-line','拆解整句','btn compact','list'):'')+btn('vocab-saved','复习我的生词','btn compact','book')+'</div>');
}
