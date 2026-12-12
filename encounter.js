let encounterRow=null;
function openEncounter(index){
 const l=lesson(),rows=ENCOUNTERS[unit()-1],row=rows[index];
 encounterRow=row;
 if(!row){
  openModal('场景交谈','<div class="kicker">'+icon('pin',15)+E(l.place)+'</div><h2>和'+E(l.speaker)+'聊聊</h2><p>选择你想说的一句日语。</p><div class="options">'+rows.map((r,i)=>btn('ask-person','<span><b lang="ja">'+E(r[0])+'</b><br><small>'+E(r[2])+'</small></span>','choice','','data-value="'+i+'"')).join('')+'</div>');
  return
 }
 openModal('场景交谈','<div class="kicker">'+icon('pin',15)+E(l.place)+'</div><h2>'+E(l.speaker)+'的回答</h2><div class="bubble"><span>旅行者</span><b lang="ja">'+E(row[0])+'</b><small>'+E(row[1])+'</small><p>'+E(row[2])+'</p>'+btn('ask-sound','听问句','text-button','volume')+'</div><div class="bubble resident"><span>'+E(l.speaker)+'</span><b lang="ja">'+E(row[3])+'</b><small>'+E(row[4])+'</small><p>'+E(row[5])+'</p>'+btn('answer-sound','听回答','text-button','volume')+'</div><div class="controls">'+btn('npc','继续聊天','btn')+btn('ask-speak','我来说这句','btn primary-btn','mic')+'</div>');
 autoPlay(row[3])
}
